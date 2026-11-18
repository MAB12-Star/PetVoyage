const visibleFilter={'identityReview.status':{$nin:['archived','blocked']}};
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
function matchesOperatingCarrier(record,legs=[]){
 if(!record||['archived','blocked'].includes(record.identityReview?.status))return false;
 if(!record.identityReview?.operatorMatchRequired)return true;
 const relevant=legs.filter(l=>l.code===record.airlineCode);
 const aliases=[record.name,...record.identityReview.operatorAliases||[]].map(normalize).filter(Boolean);
 return relevant.length>0&&relevant.every(l=>!!l.operator&&aliases.includes(normalize(l.operator)));
}
module.exports={visibleFilter,matchesOperatingCarrier};
