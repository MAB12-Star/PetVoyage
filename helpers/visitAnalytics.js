'use strict';
const fs=require('node:fs'),net=require('node:net'),path=require('node:path'),os=require('node:os');
let cached={at:0,ips:new Set()};
function normalize(value){const ip=typeof value==='string'?value.trim().replace(/^::ffff:/i,''):'';return net.isIP(ip)?ip.toLowerCase():'';}
function excludedIPs(){
 if(Date.now()-cached.at<60000)return cached.ips;
 try{const rows=JSON.parse(fs.readFileSync(path.join(os.homedir(),'.petvoyage-analytics-excluded-ips.json'),'utf8'));if(!Array.isArray(rows))throw Error('Expected array');cached={at:Date.now(),ips:new Set(rows.map(normalize).filter(Boolean))};}
 catch{cached={at:Date.now(),ips:new Set()};}
 return cached.ips;
}
function clientIP(req){
 const remote=normalize(req.socket?.remoteAddress);
 // Nginx overwrites X-Real-IP with its peer address. Trust it only from local nginx.
 if(['127.0.0.1','::1'].includes(remote))return normalize(req.headers?.['x-real-ip'])||remote;
 return remote;
}
function shouldTrack(req,excluded=excludedIPs()){return req.user?.role!=='admin'&&!excluded.has(clientIP(req));}
module.exports={shouldTrack,clientIP,normalize};
