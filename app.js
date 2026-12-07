// Isolated staging receives an explicit environment; never load a production .env.
if (process.env.NODE_ENV !== 'staging') require('dotenv').config();

const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const methodOverride = require('method-override');
const ejsMate = require('ejs-mate');
const session = require('express-session');
const flash = require('connect-flash');
const passport = require('passport');
const MongoStore = require('connect-mongo');

const ExpressError = require('./utils/ExpressError');
const User = require('./models/User');

// Routes
const auth = require('./routes/auth');
const regulations = require('./routes/regulations');
const flightRoutes = require('./routes/flights');
const favoritesRoutes = require('./routes/favorites');
const aboutUs = require('./routes/aboutUs');
const contactUs = require('./routes/contactUs');
const tips = require('./routes/tips');
const toDoListRoutes = require('./routes/toDoList');
const reviewsRoutes = require('./routes/reviews');
const airlineRoutes = require('./routes/airlines');
const airlineList = require('./routes/airlineList');
const countryRegulationListRoutes = require('./routes/countryRegulationList');
const blog = require('./routes/blog');
const findAVet = require('./routes/findAVet');
// top with other routes
const adminRoutes = require('./routes/admin');
const aiRoutes = require('./routes/ai');

const { attachRandomReview } = require('./middleware');
const { attachFeaturedStory } = require('./middleware');
const Ad = require('./models/ad');
const legalRoutes = require('./routes/legal');
const { ensureAuth } = require('./middleware');
const bcrypt = require('bcrypt');
const accountRoutes = require('./routes/account');
const { attachAds } = require('./middleware');
const sitemapRoutes = require('./routes/sitemap');
const { redirectOldAirlineLinks, toDoListMiddleware } = require('./middleware');
const e = require('connect-flash');
const pagesRoutes = require('./routes/pages');





const db = mongoose.connection;
db.on('error', () => console.error('Database connection error.'));

const app = express();
const IS_STAGING = process.env.NODE_ENV === 'staging';
if (IS_STAGING) {
  app.use((req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.locals.robots = 'noindex, nofollow, noarchive';
    next();
  });
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send('User-agent: *\nDisallow: /\n');
  });
}
app.engine('ejs', ejsMate);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  res.locals.req = req;
  next();
});

app.use(methodOverride('_method'));
app.use(express.static('public'));
app.use(express.json());

const IS_DEV  = process.env.NODE_ENV === 'development';
const IS_PROD = process.env.NODE_ENV === 'production';

// Enforce canonical ONLY in prod
if (IS_PROD) {
  app.set('trust proxy', true); // only needed behind nginx/proxy in prod
  app.use((req, res, next) => {
    const desiredHost = process.env.CANONICAL_HOST || 'www.petvoyage.ai';
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    if (!isHttps || req.headers.host !== desiredHost) {
      return res.redirect(301, `https://${desiredHost}${req.originalUrl}`);
    }
    next();
  });
}







// Minimal: build a URL for templates, no redirects
app.use((req, res, next) => {
    try {
      const u = new URL(`${req.protocol}://${req.get('host')}${req.originalUrl}`);
      res.locals.safeOgUrl = u.toString();
    } catch {
      res.locals.safeOgUrl = 'https://localhost:3000/';
    }
    const baseUrl = (process.env.BASE_URL || 'https://www.petvoyage.ai').replace(/\/+$/, '');
    res.locals.baseUrl = baseUrl;
    res.locals.siteName = 'PetVoyage';
    res.locals.ogUrl = null;
    next();
  });
  
  
 

// 📦 Session config
// Serve XML sitemap before session middleware so crawlers do not receive cookies.
app.use((req, res, next) => {
  if (req.path.toLowerCase() === '/sitemap.xml') {
    return sitemapRoutes(req, res, next);
  }
  next();
});

const sessionConfig = {
    secret: process.env.SESSION_SECRET || 'defaultSecret',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        clientPromise: db.asPromise().then(() => db.getClient()),
        touchAfter: 24 * 3600
    }),
    cookie: {
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 24 * 7,
        expires: Date.now() + 1000 * 60 * 60 * 24 * 7
    }
};
// connect-mongo starts its TTL-index setup immediately. Handle its rejection
// now and await the same initialization before accepting HTTP requests below.
sessionConfig.store.collectionP.catch(() => {});
app.use(session(sessionConfig));
app.use(flash());

// 🔐 Auth
app.use(passport.initialize());
app.use(passport.session());



// 🌐 View locals (available in ALL templates)
app.use((req, res, next) => {
  const isAuthFn = (req.isAuthenticated && typeof req.isAuthenticated === 'function')
    ? req.isAuthenticated()
    : false;

  res.locals.storeSelections = require('./content/storeSelections.json');
  res.locals.user = req.user || null;                 // <— use this in partials
  res.locals.excludeVisitAnalytics = !require('./helpers/visitAnalytics').shouldTrack(req);
  res.locals.currentUser = res.locals.user;           // (kept for your existing templates)
  res.locals.isAuthenticated = !!isAuthFn;            // <— also use in partials
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  next();
});




app.use(require('./helpers/conversionAnalytics').middleware);
app.use(require('./helpers/conversionAnalytics').router);
app.use(require('./helpers/bookingAnalytics').middleware);
app.use(require('./helpers/bookingAnalytics').router);
app.use(require("./helpers/petFlightConcierge").staffAlert);
app.use(require('./helpers/customerTravelAccess').navigation);
app.use("/admin", require("./routes/adminAgent"));
app.use("/admin", require("./routes/adminAirlineAgent"));

app.use("/admin", adminRoutes);


// 🧠 Middleware
app.use(toDoListMiddleware);
app.use(attachAds);
// 🛣 Routes
// in app.js/server.js
app.use(attachRandomReview); 
app.use(attachFeaturedStory);
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.use('/ai', aiRoutes); // AI route near the top
//app.use('/', auth);

// Preserve older login links used by favorites, tasks and authentication guards.
app.get('/login', (req, res) => res.redirect(302, '/auth/login'));
app.use('/auth', auth);
app.use('/regulations', regulations);
app.use('/flights', flightRoutes);
app.use('/favorites', favoritesRoutes);
app.use('/aboutUs', aboutUs);
app.use('/findAVet', findAVet);
app.use('/contactUs', contactUs);
app.use('/blog', blog);
app.use('/guides', require('./routes/guides'));
app.use('/tips', tips);
app.use('/toDoList', toDoListRoutes);
app.use('/regulations/airlineList', airlineList);
app.use('/', countryRegulationListRoutes);
app.use(redirectOldAirlineLinks); // 🔁 Legacy redirect middleware
app.use('/', airlineRoutes);
app.use('/airlines', reviewsRoutes); // ✅ for nested reviews
// ... after other app.use(...)

app.use('/uploads', express.static('uploads'));



app.use('/', legalRoutes);
app.use('/account', accountRoutes);
app.use('/', sitemapRoutes);
app.use('/', pagesRoutes);




// 🗺 Sitemap route
app.get('/siteMap.xml', (req, res) => {
    res.redirect(301, '/sitemap.xml');
});

// Route for the sitemap
app.get('/sitemap', (req, res) => {
    res.render('sitemap'); // Render the sitemap view (e.g., sitemap.ejs)
});
// app.js (or wherever your routes live)
const Review = require('./models/review');
const Story  = require('./models/story'); // <-- use your actual Story model path/name


// Update profile (name + email)
app.post('/account/profile', ensureAuth, async (req, res) => {
  try {
    const { displayName, email } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      req.flash('error', 'User not found. Please log in again.');
      return res.redirect('/auth/login');
    }

    if (displayName && displayName.trim()) {
      user.displayName = displayName.trim();
    }

    if (email && email.trim() && email.trim().toLowerCase() !== user.email) {
      const newEmail = email.trim().toLowerCase();
      const existing = await User.findOne({ email: newEmail, _id: { $ne: user._id } });
      if (existing) {
        req.flash('error', 'That email is already in use by another account.');
        return res.redirect('/dashboard');
      }
      user.email = newEmail;
    }

    await user.save();
    req.flash('success', 'Profile updated.');
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Profile update error:', err);
    req.flash('error', 'Could not update profile.');
    res.redirect('/dashboard');
  }
});

// Change password
app.post('/account/password', ensureAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      req.flash('error', 'User not found. Please log in again.');
      return res.redirect('/auth/login');
    }

    if (!newPassword || !confirmPassword) {
      req.flash('error', 'Please fill out all password fields.');
      return res.redirect('/dashboard');
    }

    if (newPassword !== confirmPassword) {
      req.flash('error', 'New passwords do not match.');
      return res.redirect('/dashboard');
    }

    if (newPassword.length < 8) {
      req.flash('error', 'New password must be at least 8 characters.');
      return res.redirect('/dashboard');
    }

    // If they never had a password (OAuth-only), allow setting one
    if (user.passwordHash) {
      const ok = await bcrypt.compare(currentPassword || '', user.passwordHash);
      if (!ok) {
        req.flash('error', 'Current password is incorrect.');
        return res.redirect('/dashboard');
      }
    } else {
      // No existing password – but require currentPassword field?
      // Optional: you can skip this check entirely for first-time set.
      if (!currentPassword) {
        req.flash('error', 'Enter your current password.');
        return res.redirect('/dashboard');
      }
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    req.flash('success', 'Password updated.');
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Password change error:', err);
    req.flash('error', 'Could not change password.');
    res.redirect('/dashboard');
  }
});

// 👤 Dashboard
app.get('/dashboard', async (req, res) => {
  if (!req.isAuthenticated()) {
    req.flash('error', 'Please log in.');
    return res.redirect('/auth/login');
  }

  try {
    const user = await User.findById(req.user._id)
       .populate('savedRegulations') 

      .populate('savedFlightRegulations')
      .populate('favoriteAirlines');

    // Fetch items the user owns
    const myReviews = await Review.find({ author: req.user._id })
      .sort({ createdAt: -1 })
      .populate({ path: 'airline', select: 'name airlineCode slug' }) // optional, if you stored it
      .lean();

    const myStories = await Story.find({ author: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    res.render('dashboard', { user, myReviews, myStories });
  } catch (error) {
    console.error('Dashboard Error:', error);
    req.flash('error', 'Unable to load your data.');
    res.redirect('/');
  }
});



 // 🏠 Home
app.use('/', require('./routes/experience'));
  

// ❌ 404 Handler
app.all('*', (req, res, next) => {
    next(new ExpressError('Page Not Found', 404));
});

// ⚠️ Error Handler
app.use((err, req, res, next) => {
    const { statusCode = 500 } = err;
    if (!err.message) err.message = 'Something went wrong';
    res.status(statusCode).render('error', { err });
});

// Start only after the application and session store share a ready database.
async function startServer() {
  try {
    await mongoose.connect(process.env.mongoKey, IS_STAGING ? { serverSelectionTimeoutMS: 5000 } : {});
    await sessionConfig.store.collectionP;
    const port = Number(process.env.PORT || 3000);
    const host = process.env.HOST;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('Invalid port');
    }
    const server = app.listen(port, host, () => {
      console.log(`Serving on port ${port}; database ready.`);
      require('./helpers/tripEmail').start();
    });
    server.on('error', () => {
      console.error('Server could not start.');
      mongoose.disconnect().finally(() => { process.exitCode = 1; });
    });
  } catch {
    // Connection URLs and provider credentials must never appear in startup logs.
    console.error('Startup failed. Check database connectivity and server configuration.');
    await mongoose.disconnect();
    process.exitCode = 1;
  }
}
startServer();
