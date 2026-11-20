// routes/account.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');

const User = require('../models/User');
const { ensureAuth } = require('../middleware');

// GET /account/profile – show profile settings page
router.get('/profile', ensureAuth, async (req, res) => {
  try {
    const dbUser = await User.findById(req.user._id).select('+passwordHash');
    const hasPassword = !!dbUser.passwordHash;
    let returnCheckout='';
    if(req.user.role==='admin'&&require('../helpers/savedPets').validId(req.query.returnCheckout)){const checkout=await require('../helpers/travelCheckoutStore').get(req.query.returnCheckout,req.user._id);if(checkout&&checkout.stage==='review'&&!checkout.receipt)returnCheckout=checkout.id;}

    res.render('account/profile', {
      user: dbUser,
      hasPassword, returnCheckout, petSection:req.query.section==='pets'||!!returnCheckout, pets:await require('../helpers/savedPets').list(req.user._id), petToken:(req.session.petProfileToken ||= require('node:crypto').randomUUID())
    });
  } catch (err) {
    console.error('Profile load error:', err);
    req.flash('error', 'Unable to load your profile.');
    res.redirect('/dashboard');
  }
});

// POST /account/profile – update profile + optional password change
router.post('/profile', ensureAuth, async (req, res) => {
  const { displayName, email, currentPassword, newPassword, confirmPassword } = req.body;

  const fail = (msg) => {
    req.flash('error', msg);
    return res.redirect('/account/profile');
  };

  try {
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) return fail('User not found.');

    // --- 1) Update basic profile fields ---
    if (displayName) user.displayName = displayName.trim();
    if (email) user.email = email.trim().toLowerCase();

    // --- 2) Handle password change / set ---
    const anyPasswordField =
      (currentPassword && currentPassword.trim()) ||
      (newPassword && newPassword.trim()) ||
      (confirmPassword && confirmPassword.trim());

    if (anyPasswordField) {
      const hasPassword = !!user.passwordHash;
      const newPass = (newPassword || '').trim();
      const confirmPass = (confirmPassword || '').trim();
      const currentPass = (currentPassword || '').trim();

      // basic checks
      if (!newPass || !confirmPass) {
        return fail('Please enter and confirm your new password.');
      }
      if (newPass !== confirmPass) {
        return fail('New passwords do not match.');
      }
      if (newPass.length < 8) {
        return fail('Password must be at least 8 characters long.');
      }

      // if they already have a password, require current password
      if (hasPassword) {
        if (!currentPass) {
          return fail('Please enter your current password.');
        }

        const ok = await bcrypt.compare(currentPass, user.passwordHash);
        if (!ok) {
          return fail('Current password is incorrect.');
        }
      }

      // all good – set / change password
      const salt = await bcrypt.genSalt(12);
      user.passwordHash = await bcrypt.hash(newPass, salt);
    }

    await user.save();

    req.flash('success', 'Profile updated successfully.');
    res.redirect('/account/profile');
  } catch (err) {
    console.error('Profile update error:', err);

    // Handle duplicate email nicely
    if (err.code === 11000 && err.keyPattern && err.keyPattern.email) {
      req.flash('error', 'That email is already in use by another account.');
    } else {
      req.flash('error', 'Unable to update your profile. Please try again.');
    }

    res.redirect('/account/profile');
  }
});


router.get('/pets',ensureAuth,(req,res)=>res.redirect('/account/profile?section=pets#your-pets'));
router.get('/pets/:id/photo',ensureAuth,require('../helpers/petProfilePhotos').show);
router.post('/pets',ensureAuth,require('../helpers/petProfilePhotos').receive,async(req,res)=>{
  if(!require('../helpers/bookingWorkspace').sameSite(req)||!req.session.petProfileToken||req.body.token!==req.session.petProfileToken)return res.sendStatus(403);
  const service=require('../helpers/savedPets'),back=req.user.role==='admin'&&service.validId(req.body.returnCheckout)?req.body.returnCheckout:'';
  let saved=false;
  try{
    const petId=await service.save(req.user._id,req.body);saved=true;
    if(petId)await require('../helpers/petProfilePhotos').save(req.user._id,petId,req.file,req.body.removePhoto);
    if(back)await service.attach(back,req.user._id,petId);
    req.flash('success',back?'Pet saved and selected for this trip.':'Pet profile updated.');
    return res.redirect(303,back?'/travel-checkout/'+back+'#pets-trip':'/account/profile?section=pets#your-pets');
  }catch(error){req.flash('error',saved?'Your pet profile was saved. '+error.message:error.message);}
  res.redirect(303,'/account/profile?section=pets'+(back?'&returnCheckout='+encodeURIComponent(back):'')+'#your-pets');
});
module.exports = router;
