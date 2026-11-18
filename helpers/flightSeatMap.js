function meta(service) {
 const seat=service.metadata?.seat||{},match=String(seat.seatNumber||service.name||'').match(/\b(\d+)([A-Za-z]+)\b/);
 const row=Number(seat.seatRow??match?.[1]),column=String(seat.seatColumn||match?.[2]||'').toUpperCase();
 return {row,column,number:seat.seatNumber||row+column,type:seat.seatType||'standard',position:seat.position||'',available:seat.available!==false};
}
function build(item,segment,passengerIndex) {
 const person=item.travelers?.[passengerIndex];
 const seats=(item.seatMapSeats||item.services||[]).filter(s=>s.category==='seat'&&s.segmentKey===segment&&(s.passengerIndex===undefined||s.passengerIndex===passengerIndex)&&(!s.passengerType||s.passengerType==='ALL'||!person||s.passengerType===['ADT','CHD','INF'][person.passengerType])).map(s=>({...meta(s),service:s,index:(item.services||[]).findIndex(x=>x.serviceId===s.serviceId&&x.segmentKey===s.segmentKey)})).filter(s=>Number.isInteger(s.row)&&s.row>0&&s.row<1000&&/^[A-Z]{1,2}$/.test(s.column));
 const columns=[...new Set(seats.map(s=>s.column))].sort(),numbers=[...new Set(seats.map(s=>s.row))].sort((a,b)=>a-b),positions=new Map();
 for(const column of columns){const counts={};for(const s of seats.filter(s=>s.column===column))counts[s.position]=(counts[s.position]||0)+1;positions.set(column,Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0]);}
 const gaps=new Set();for(let i=1;i<columns.length;i++)if(positions.get(columns[i-1])==='aisle'&&positions.get(columns[i])==='aisle')gaps.add(i);if(!gaps.size&&columns.length>1)gaps.add(Math.floor(columns.length/2));
 return {columns,gaps,rows:numbers.map(row=>({number:row,exit:seats.some(s=>s.row===row&&(s.type==='exit_row'||/exit row/i.test(s.service.name||''))),cells:columns.map(column=>seats.find(s=>s.row===row&&s.column===column)||null)}))};
}
module.exports={build,meta};
