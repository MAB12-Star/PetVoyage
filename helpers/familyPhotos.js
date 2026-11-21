'use strict';
const photos=require('../content/family-photo-library.json');
module.exports=function pair(seed=''){
 let hash=0;for(const character of String(seed))hash=(hash*31+character.charCodeAt(0))>>>0;
 const index=hash%photos.length;
 return [photos[index],photos[(index+4)%photos.length]];
};
