'use strict';
// Exclude signed-in staff traffic. No IP address is collected or disclosed by this helper.
function shouldTrack(req){return req.user?.role!=='admin';}
module.exports={shouldTrack};
