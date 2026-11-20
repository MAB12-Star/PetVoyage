const express = require('express');
const router = express.Router();
const User = require('../models/User');
const workspace = require('../helpers/bookingWorkspace');
const { randomUUID } = require('node:crypto');


function ensureToDoSections(user) {
  if (!user.toDoList) user.toDoList = new Map();
  if (!user.toDoList.has("To-Do")) user.toDoList.set("To-Do", []);
  if (!user.toDoList.has("in-progress")) user.toDoList.set("in-progress", []);
  if (!user.toDoList.has("completed")) user.toDoList.set("completed", []);
}

// Default checklist structure
const STARTER_LIST = {
  "To-Do": [
    "Research your destination country's pet import requirements (<a href='/getCountryRegulationList' class='link-primary'>View Country Policies</a>)",
    "Check airline or roadway routes (<a href='/regulations/airlineList' class='link-primary'>Airline Policies</a>)",
    "Find a vet for your health certificate (<a href='/findAVet' class='link-primary'>Find a Vet</a>)",
    "Purchase an airline-approved carrier (<a href='https://petsvoyage.myshopify.com/collections/carriers' class='link-success'>Shop Now</a>)",
  ],
  "in-progress": [],
  "completed": [],
};


// GET To-Do List Page
// routes/toDoList.js
// routes/toDoList.js
router.post('/removeTrip',require('../middleware').ensureAuth,async(req,res)=>{
 if(!workspace.sameSite(req)||!req.session.bookingWorkspaceToken||req.body.token!==req.session.bookingWorkspaceToken)return res.sendStatus(403);
 try{await workspace.removeTrip(req.user._id,req.body.tripId);req.flash('success','Trip and its associated tasks removed. Airline and hotel reservations were not cancelled.');}
 catch(error){req.flash('error',error.message||'Trip could not be removed. Please retry.');}
 return res.redirect(303,'/toDoList');
});
router.get('/carrier-options',require('../middleware').ensureAuth,require('../helpers/tripTaskOptions').products);
router.get('/vet-maps.js',require('../middleware').ensureAuth,require('../helpers/tripTaskOptions').maps);
router.get('/', async (req,res) => {
  res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');
  let bookingTrips=[],workspaceWarning='';
  const token=req.isAuthenticated()?(req.session.bookingWorkspaceToken ||= randomUUID()):'';
  if(req.isAuthenticated()){
    try{
      let user=await User.findById(req.user._id);
      if(user){
        ensureToDoSections(user);
        if(['To-Do','in-progress','completed'].every(section=>!user.toDoList.get(section)?.length)){
          user.toDoList=new Map(Object.entries(STARTER_LIST));await user.save();
        }
        try{bookingTrips=await workspace.sync(req.user._id);}catch{workspaceWarning='Your existing tasks are available. Connected travel dates could not refresh; try again shortly.';}
        user=await User.findById(req.user._id);
        const toDoList=Object.fromEntries(['To-Do','in-progress','completed'].map(section=>[section,user.toDoList.get(section)||[]]));
        return res.render('regulations/toDoList',{toDoList,travelTimeline:require('../helpers/tripTimeline').events(bookingTrips,toDoList,typeof req.query.trip==='string'?req.query.trip:''),isAuthenticated:true,user,bookingTrips,workspaceWarning,bookingWorkspaceToken:token,selectedBookingTrip:typeof req.query.trip==='string'?req.query.trip:''});
      }
    }catch{console.error('Task workspace could not load.');}
  }
  return res.render('regulations/toDoList',{toDoList:STARTER_LIST,isAuthenticated:false,user:null,bookingTrips,workspaceWarning,bookingWorkspaceToken:'',selectedBookingTrip:''});
});


router.get('/calendar.ics',async(req,res,next)=>{
  if(!req.isAuthenticated())return res.redirect('/login');
  try{
    const trips=await workspace.sync(req.user._id),user=await User.findById(req.user._id).select('toDoList').lean();
    const entries=require('../helpers/tripTimeline').events(trips,user?.toDoList||{},typeof req.query.trip==='string'?req.query.trip:'');
    res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Content-Type':'text/calendar; charset=utf-8','Content-Disposition':'attachment; filename="petvoyage-trip.ics"'});
    res.send(require('../helpers/tripCalendar')(entries));
  }catch(error){next(error);}
});

// POST route to update the to-do list
router.post('/update',async(req,res)=>{
  if(!req.isAuthenticated())return res.status(401).json({error:'Unauthorized'});
  if(!workspace.sameSite(req))return res.sendStatus(403);
  try{res.json(await workspace.mutateTask(req.user._id,'move',req.body.task,req.body.fromSection,req.body.toSection));}
  catch(err){res.status(err.status||400).json({error:err.message});}
});

// Add a task

router.post('/add',async(req,res)=>{
  if(!req.isAuthenticated())return res.status(401).json({error:'Unauthorized'});
  if(!workspace.sameSite(req))return res.sendStatus(403);
  try{res.json(await workspace.mutateTask(req.user._id,'add',req.body.task));}
  catch(err){res.status(err.status||400).json({error:err.message});}
});

// Delete a single task from a section
router.post('/deleteTask',async(req,res)=>{
  if(!req.isAuthenticated())return res.status(401).json({error:'Unauthorized'});
  if(!workspace.sameSite(req))return res.sendStatus(403);
  try{res.json({ok:true,toDoList:await workspace.mutateTask(req.user._id,'delete',req.body.task,req.body.section)});}
  catch(err){res.status(err.status||400).json({error:err.message});}
});
router.post('/restoreBookingTasks',async(req,res)=>{
  if(!req.isAuthenticated())return res.sendStatus(401);
  if(!workspace.sameSite(req)||typeof req.body.token!=='string'||!req.session.bookingWorkspaceToken||req.body.token!==req.session.bookingWorkspaceToken)return res.sendStatus(403);
  try{await workspace.restore(req.user._id,String(req.body.tripId||''));res.redirect(303,'/toDoList?trip='+encodeURIComponent(req.body.tripId));}
  catch{res.status(400).send('This trip could not be restored. Return to My To-Do.');}
});

// Delete a single uploaded document by URL (or name)
router.post('/deleteDoc', async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  const { url, name } = req.body; // prefer url since it's unique
  if (!url && !name) return res.status(400).json({ error: 'Missing url or name' });

  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!Array.isArray(user.uploadedDocs)) user.uploadedDocs = [];

    const before = user.uploadedDocs.length;
    user.uploadedDocs = user.uploadedDocs.filter(d => {
      if (url) return d.url !== url;
      return d.name !== name;
    });

    if (user.uploadedDocs.length === before) {
      return res.status(404).json({ error: 'Document not found' });
    }

    await user.save();
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Error deleting document:', err);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});


// Reset to defaults
router.post('/reset', async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const user = await User.findById(req.user._id);
    user.toDoList = new Map(Object.entries(STARTER_LIST));
    await user.save();
    res.redirect('/toDoList');
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reset' });
  }
});

// ======================
// Document Upload Routes
// ======================
const multer = require('multer');
const path = require('path');

// Serve uploads if you haven't already:
// app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Configure Multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/docs/'),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});

const upload = multer({ storage });

// POST: Upload Pet Travel Document
router.post('/uploadDoc', upload.single('doc'), async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Grab custom display name from the form
    const rawName = (req.body.docName || '').trim();

    // Fallback to original filename if custom name is empty
    const displayName = rawName.length ? rawName : (req.file?.originalname || 'Untitled');

    // (Optional) cap length to something reasonable
    const safeName = displayName.slice(0, 120);

    if (!Array.isArray(user.uploadedDocs)) user.uploadedDocs = [];

    user.uploadedDocs.push({
      name: safeName,                                 // the name you’ll show in the list
      original: req.file?.originalname || safeName,   // keep original too (optional)
      url: `/uploads/docs/${req.file.filename}`,      // where the file lives
      // (Optional) store mime or uploadedAt:
      // mime: req.file.mimetype,
      // uploadedAt: new Date(),
    });

    await user.save();
    res.redirect('/toDoList');
  } catch (err) {
    console.error('Error uploading document:', err);
    res.status(500).json({ error: 'Failed to upload document' });
  }
});



module.exports = router;
