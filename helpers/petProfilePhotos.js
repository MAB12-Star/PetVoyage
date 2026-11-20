'use strict';
const mongoose=require('mongoose'),sharp=require('sharp'),multer=require('multer');
const photos=()=>mongoose.connection.collection('private_pet_profile_photos');
const pets=()=>mongoose.connection.collection('private_pet_profiles');
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:30,fieldSize:5000}}).single('photo');
function receive(req,res,next){if(!require('./bookingWorkspace').sameSite(req))return res.sendStatus(403);upload(req,res,error=>{if(error){req.flash('error','Choose one JPG, PNG or WebP photo, up to 5 MB.');return res.redirect(303,'/account/pets');}next();});}
async function normalize(buffer){const image=sharp(buffer,{limitInputPixels:24000000,failOn:'error'}),meta=await image.metadata();if(!['jpeg','png','webp'].includes(meta.format)||meta.pages>1)throw Error('Choose a still JPG, PNG or WebP photo.');return image.rotate().resize(800,800,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();}
async function save(owner,id,file,remove){const key={_id:id,owner:String(owner)};if(!await pets().findOne(key))throw Error('Pet not found in your account.');if(file){const data=await normalize(file.buffer);await photos().updateOne(key,{$set:{data,updatedAt:new Date()}},{upsert:true});await pets().updateOne(key,{$set:{hasPhoto:true}});}else if(remove==='yes'){await photos().deleteOne(key);await pets().updateOne(key,{$unset:{hasPhoto:''}});}}
async function show(req,res){if(!require('./savedPets').validId(req.params.id))return res.sendStatus(404);const key={_id:req.params.id,owner:String(req.user._id)};if(!await pets().findOne(key))return res.sendStatus(404);const photo=await photos().findOne(key);if(!photo)return res.sendStatus(404);res.set({'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});return res.send(Buffer.isBuffer(photo.data)?photo.data:Buffer.from(photo.data.buffer));}
module.exports={receive,normalize,save,show};
