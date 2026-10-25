import { SYSTEM_ERRORS, effectiveStatus, type MetricAttempt } from "./metrics";
export function canInclude(row: MetricAttempt & {protocolVersion:string;eventCount:number;errorCount?:number}, now=new Date()){
 return effectiveStatus(row,now)!=="running" && row.protocolVersion==="auth-study-v2" &&
 Math.max(row.errorCount ?? 0, row.errorEvents.length)<200 && !row.errorEvents.some(e=>(SYSTEM_ERRORS as readonly string[]).includes(e.code));
}
