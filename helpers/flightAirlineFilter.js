'use strict';
const code=value=>String(value||'').trim().toUpperCase();
function matches(journey,selected){const wanted=code(selected);if(!wanted)return true;const segments=journey.segments||[];return segments.length>0&&segments.every(segment=>code(segment.code)===wanted||code(segment.marketingCode)===wanted);}
module.exports={matches};
