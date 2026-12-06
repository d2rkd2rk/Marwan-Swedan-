import {NextResponse} from 'next/server';
import db from '@/lib/db';
import {ensureOpenCaseSchema} from '@/lib/open-case';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureOpenCaseSchema();
    await db.unsafe("delete from open_case_weekly_leaderboard where week_start < (date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo')");
    const cases = await db.unsafe("select c.id,c.title,c.slug,c.description,c.difficulty,c.points,c.opens_at,c.closes_at,c.created_at,(select count(*)::int from open_case_questions q where q.case_id=c.id) as question_count,(select count(*)::int from open_case_submissions s where s.case_id=c.id) as participants from open_cases c where c.status='published' order by c.created_at desc");
    const leaders = await db.unsafe("select u.id,u.name,u.username,l.points,l.cases_solved,l.last_submitted_at from open_case_weekly_leaderboard l join users u on u.id=l.user_id where l.week_start=(date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo') and l.is_hidden=false order by l.points desc,l.last_submitted_at asc,u.username asc limit 50");
    return NextResponse.json({cases,leaderboard:leaders,weekStartsAt:(await db.unsafe("select date_trunc('week',now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo' as value"))[0]?.value||null});
  } catch (error) {
    console.error('OPEN_CASE_LOAD_FAILED',error);
    return NextResponse.json({error:'Could not load Open Case.'},{status:500});
  }
}
