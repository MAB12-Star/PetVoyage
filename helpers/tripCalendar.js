const {createHash}=require('node:crypto');
const clean=value=>String(value||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
function fold(line){const output=[];let part='',count=0;for(const char of line){const size=Buffer.byteLength(char);if(count+size>73){output.push(part);part=' ';count=1;}part+=char;count+=size;}output.push(part);return output.join('\r\n');}
module.exports=entries=>{
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PetVoyage//Travel Timeline//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const event of entries.filter(e=>e.status!=='completed')){
 const date=event.windowStart||event.date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
 const id=createHash('sha256').update([event.tripId,event.title,event.date].join('|')).digest('hex');
 lines.push('BEGIN:VEVENT','UID:'+id+'@petvoyage.ai','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),'DTSTART;VALUE=DATE:'+date.replaceAll('-',''),'SUMMARY:'+clean((event.test?'TEST - ':'')+event.title),'DESCRIPTION:'+clean(event.trip+'. Review the latest booking and requirements in My To-Do. '+(event.windowStart?'Valid window '+event.windowStart+' through '+(event.deadline||event.date)+'. ':'')+'Calendar dates are reminders. Refer to your booking for exact local flight times.'),'URL:https://www.petvoyage.ai/toDoList','BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:Review your PetVoyage travel task','END:VALARM','END:VEVENT');
 }lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
};
