import type {Metadata} from 'next';
import OpenCaseClient from './OpenCaseClient';

export const metadata:Metadata={
 title:'The Open Case — Digital Forensics Challenges',
 description:'Investigate digital evidence, solve free cybersecurity cases, and compete on the PROVENRA weekly leaderboard.',
 alternates:{canonical:'/open-case'},
 openGraph:{title:'THE OPEN CASE | PROVENRA',description:'Investigate. Analyze. Prove. Free digital forensics challenges and a weekly leaderboard.'}
};

export default function OpenCasePage(){return <OpenCaseClient/>}
