import Image from 'next/image';
import styles from './ProvenraCertificate.module.css';

type Props = {
  name: string;
  title: string;
  date: string;
  kind: 'course' | 'path';
  certificateId: string;
  verifyUrl: string;
};

function formatRecipientName(value:string){
  return value.replace(/(^|[\\s-])([a-z])/g,(_match,separator,letter)=>separator+letter.toUpperCase());
}

export default function ProvenraCertificate({name,title,date,kind,certificateId,verifyUrl}:Props) {
  return (
    <article className={styles.certificate}>
      <Image
        src="/images/provenra-certificate-template.png"
        alt="PROVENRA certificate of completion"
        fill
        priority
        unoptimized
        sizes="(max-width: 900px) 100vw, 1180px"
        className={styles.artwork}
      />
      <div className={styles.nameplate} aria-hidden="true" />
      <div className={styles.recipient}>{formatRecipientName(name)}</div>
      <div className={styles.completion}>
        <span>has successfully completed {kind === 'course' ? 'the course' : 'the learning path'} in </span>
        <strong>{title}</strong>
      </div>
      <div className={styles.date}>{date}</div>
      <a className={styles.verificationQr} href={verifyUrl} aria-label={'Verify certificate '+certificateId}>
        <img src={'https://quickchart.io/qr?size=180&margin=1&text='+encodeURIComponent(verifyUrl)} alt={'QR code to verify certificate '+certificateId}/>
        <span>VERIFY</span>
      </a>
    </article>
  );
}
