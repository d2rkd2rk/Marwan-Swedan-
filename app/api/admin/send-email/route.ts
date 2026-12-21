import {NextResponse} from 'next/server';
import {DeleteObjectCommand,GetObjectCommand,S3Client} from '@aws-sdk/client-s3';
import db from '@/lib/db';
import {adminEmail,requireAdmin} from '@/lib/auth';
import {audit} from '@/lib/security';
import {sendBulkEmail,sendEmailWithAttachments} from '@/lib/email';

export const maxDuration = 60;

const allowedAttachmentTypes = new Set([
  'image/jpeg','image/png','image/webp','image/gif','image/avif',
  'application/pdf','application/zip','application/x-zip-compressed','text/plain','text/markdown',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'
]);

function storage() {
  const accessKeyId=process.env.TIGRIS_STORAGE_ACCESS_KEY_ID;
  const secretAccessKey=process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY;
  const Bucket=process.env.TIGRIS_STORAGE_BUCKET;
  if(!accessKeyId||!secretAccessKey||!Bucket)throw new Error('TIGRIS_NOT_CONFIGURED');
  return {
    Bucket,
    client:new S3Client({
      region:'auto',
      endpoint:'https://t3.storage.dev',
      credentials:{accessKeyId,secretAccessKey},
      forcePathStyle:false
    })
  };
}

export async function POST(request: Request) {
  let cleanupClient:S3Client|null=null;
  let cleanupBucket='';
  let cleanupKeys:string[]=[];
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const rawRecipientIds: unknown[] = Array.isArray(body.recipientIds) ? body.recipientIds : [];
    const recipientIds: string[] = [...new Set<string>(rawRecipientIds.map(id => String(id)))];
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();
    const rawAttachments = body.attachments === undefined ? [] : body.attachments;

    if (!recipientIds.length) return NextResponse.json({error: 'Select at least one recipient.'}, {status: 400});
    if (recipientIds.some((id: string) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
      return NextResponse.json({error: 'One or more recipients are invalid.'}, {status: 400});
    }
    if (!subject || subject.length > 200) return NextResponse.json({error: 'Subject is required and must be 200 characters or fewer.'}, {status: 400});
    if (!message || message.length > 10000) return NextResponse.json({error: 'Message is required and must be 10,000 characters or fewer.'}, {status: 400});
    if (!Array.isArray(rawAttachments)) return NextResponse.json({error: 'Invalid attachments.'}, {status: 400});
    if (rawAttachments.length > 5) return NextResponse.json({error: 'You can attach up to 5 files.'}, {status: 400});
    if (rawAttachments.length && recipientIds.length > 100) return NextResponse.json({error: 'When sending attachments, select no more than 100 recipients.'}, {status: 400});

    const excludedEmail = String(adminEmail).toLowerCase();
    const recipients = await db`select id,email from users
      where id = any(${db.array(recipientIds, 2950)})
        and lower(email) <> lower(${excludedEmail})
        and coalesce(role,'student') <> 'admin'
      order by created_at desc`;
    if (recipients.length !== recipientIds.length) {
      return NextResponse.json({error: 'Some selected recipients are unavailable. Refresh the list and try again.'}, {status: 400});
    }

    if (!rawAttachments.length) {
      const result = await sendBulkEmail(recipients.map((user: any) => String(user.email)), subject, message);
      await audit(admin.id, 'send_admin_email', request, {recipientCount: recipients.length, sent: result.sent, failed: result.failed, attachmentCount: 0, subject});
      return NextResponse.json({ok: result.failed === 0, recipients: recipients.length, ...result});
    }

    const attachmentsMeta = rawAttachments.map((item: any) => ({
      key: String(item?.key || ''),
      name: String(item?.name || ''),
      type: String(item?.type || ''),
      size: Number(item?.size || 0)
    }));
    const prefix = `email-attachments/${admin.id}/`;
    let totalSize = 0;
    for (const item of attachmentsMeta) {
      const safeName = item.name.replace(/[\\/\r\n"]/g, '_').trim();
      if (!item.key.startsWith(prefix) || item.key.length > 1024 || item.key.includes('..') ||
          !safeName || safeName.length > 150 || !allowedAttachmentTypes.has(item.type) ||
          !Number.isFinite(item.size) || item.size <= 0 || item.size > 10_000_000) {
        return NextResponse.json({error: 'One or more attachments are invalid.'}, {status: 400});
      }
      item.name = safeName;
      totalSize += item.size;
    }
    if (totalSize > 15_000_000) return NextResponse.json({error: 'All attachments together must be 15 MB or smaller.'}, {status: 400});

    const {Bucket,client}=storage();
    cleanupClient=client;
    cleanupBucket=Bucket;
    cleanupKeys=attachmentsMeta.map((item: any)=>item.key);

    const attachments:any[]=[];
    let actualTotal=0;
    for (const item of attachmentsMeta) {
      const object=await client.send(new GetObjectCommand({Bucket,Key:item.key}));
      if (!object.Body || !object.ContentLength || object.ContentLength > 10_000_000 ||
          (object.ContentType && object.ContentType !== item.type)) {
        throw new Error('INVALID_EMAIL_ATTACHMENT');
      }
      const bytes=await object.Body.transformToByteArray();
      if (!bytes.length || bytes.length > 10_000_000 || bytes.length !== item.size) throw new Error('INVALID_EMAIL_ATTACHMENT');
      actualTotal+=bytes.length;
      if (actualTotal > 15_000_000) throw new Error('INVALID_EMAIL_ATTACHMENT');
      attachments.push({
        filename:item.name,
        content:Buffer.from(bytes).toString('base64'),
        });
    }

    let sent=0;
    let failed=0;
    for (let offset=0;offset<recipients.length;offset+=5) {
      const group=recipients.slice(offset,offset+5);
      const results=await Promise.all(group.map(async (user:any)=>{
        try {
          await sendEmailWithAttachments(String(user.email),subject,message,attachments);
          return true;
        } catch (error) {
          console.error('ADMIN_EMAIL_ATTACHMENT_RECIPIENT_FAILED',{message:error instanceof Error?error.message:'unknown'});
          return false;
        }
      }));
      sent+=results.filter(Boolean).length;
      failed+=results.length-results.filter(Boolean).length;
    }
    await audit(admin.id, 'send_admin_email', request, {recipientCount: recipients.length, sent, failed, attachmentCount: attachments.length, subject});
    return NextResponse.json({ok: failed === 0, recipients: recipients.length, sent, failed, attachmentCount: attachments.length});
  } catch (error: any) {
    console.error('ADMIN_EMAIL_SEND_FAILED', {message: error instanceof Error ? error.message : 'unknown'});
    const forbidden = error?.message === 'FORBIDDEN';
    const unauthenticated = error?.message === 'UNAUTHENTICATED';
    const notConfigured = error?.message === 'EMAIL_NOT_CONFIGURED';
    const invalidAttachment = error?.message === 'INVALID_EMAIL_ATTACHMENT';
    const storageNotConfigured = error?.message === 'TIGRIS_NOT_CONFIGURED';
    return NextResponse.json({
      error: forbidden ? 'Forbidden' : unauthenticated ? 'Authentication required' : notConfigured ? 'Email delivery is not configured on the server.' : invalidAttachment ? 'One or more attachments could not be read. Please remove them and upload again.' : storageNotConfigured ? 'File storage is not configured on the server.' : 'Could not send the email.',
    }, {status: forbidden ? 403 : unauthenticated ? 401 : notConfigured || storageNotConfigured ? 503 : invalidAttachment ? 400 : 500});
  } finally {
    if (cleanupClient && cleanupKeys.length) {
      await Promise.all(cleanupKeys.map(async key=>{
        try { await cleanupClient!.send(new DeleteObjectCommand({Bucket:cleanupBucket,Key:key})); }
        catch(error) { console.warn('EMAIL_ATTACHMENT_CLEANUP_FAILED',error instanceof Error?error.message:'unknown'); }
      }));
    }
  }
}
