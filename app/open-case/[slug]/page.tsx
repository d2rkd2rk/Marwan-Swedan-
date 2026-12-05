import CaseDetailClient from './CaseDetailClient';
export default async function OpenCaseDetailPage({params}:{params:Promise<{slug:string}>}){const {slug}=await params;return <CaseDetailClient slug={slug}/>}
