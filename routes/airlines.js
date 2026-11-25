const express = require('express');
const router = express.Router();
const Airline = require('../models/airline'); // Import the correct Airline model
const { redirectOldAirlineLinks } = require('../middleware');

router.use(redirectOldAirlineLinks);
// Route to fetch all airlines (names only)
router.get('/airlines', async (req, res) => {
    try {
        const airlines = await Airline.find(require('../helpers/airlineIdentity').visibleFilter, 'name _id slug logo'); // Fetch name, _id, and slug
        res.json(airlines); // Return as JSON
    } catch (error) {
        console.error("Error fetching airlines:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
});


// Keep the legacy directory URL ahead of the dynamic airline slug route.
router.get('/airlines/list', (req, res) => {
  res.redirect(302, '/regulations/airlineList');
});

// Route to fetch airline details by slug
router.get('/airlines/:slug', redirectOldAirlineLinks, async (req, res) => {
  try {
    const slug = req.params.slug;
    const airline = await Airline.findOne({ slug }).lean().exec();

    if (!airline) return res.status(404).send("Airline not found.");

    if(airline.identityReview?.status==='archived'){
      if(airline.identityReview.replacementSlug)return res.redirect(301,'/airlines/'+encodeURIComponent(airline.identityReview.replacementSlug));
      res.set('X-Robots-Tag','noindex, nofollow');
      return res.status(410).send('This historical or non-flight record is excluded from current flight policies. Browse https://www.petvoyage.ai/regulations/airlineList for current carriers.');
    }
    if(airline.identityReview?.policyNeedsReview||airline.identityReview?.status==='blocked'){
      for(const field of ['body','PetPolicySummary','destinationRestrictions','petCargoDetails','healthDocumentationDetails','inCompartmentDetails','inCargoDetails','carrierCompartmentDetails','carrierCargoDetails','dangerousBreedList','brachycephalicBreedList','serviceAnimalDetails','esaDetails'])airline[field]='';
      for(const field of ['microchip','healthCertificate','inCompartment','inCargo','dangerousBreeds','brachycephalic','serviceAnimals','esAnimals','petShipping'])airline[field]=undefined;
      airline.healthVaccinations=[];
      airline.inCompartmentAnimals=[];
      airline.inCargoAnimals=[];
      airline.ImprovedPetPolicySummary='This airline identity or full pet policy is being verified. Source-linked fee references in Scout are not confirmation that a pet can travel on a particular itinerary. Please confirm the operating airline, route and transport method.';
    }
    const airlineName = airline.name || 'This Airline';

    // ✅ ALWAYS use canonical base URL (avoid http behind proxy)
    const base = (process.env.BASE_URL || 'https://www.petvoyage.ai').replace(/\/+$/, '');
    const link = `${base}/airlines/${airline.slug}`;

    // ✅ Make OG image absolute
    const ogImage = (airline.logo && airline.logo.startsWith('http'))
      ? airline.logo
      : `${base}${airline.logo || '/images/Logo.png'}`;

    // ✅ Clean summary for JSON-LD (no HTML)
    const plainSummary = (airline.ImprovedPetPolicySummary || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240);

    // ✅ JSON-LD Structured Data (AUTOMATIC for all airlines)
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": `${airlineName} Pet Policy`,
      "description": plainSummary || `Pet travel policy details for ${airlineName}.`,
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": link
      },
      "author": {
        "@type": "Organization",
        "name": "PetVoyage"
      },
      "publisher": {
        "@type": "Organization",
        "name": "PetVoyage",
        "logo": {
          "@type": "ImageObject",
          "url": `${base}/images/PetVoyageLogo.png`
        }
      },
      "image": ogImage,
      "dateModified": new Date(
        airline.updatedAt || airline.createdAt || Date.now()
      ).toISOString()
    };

    res.render('regulations/showAirline', {
      airlinePolicyPage: require('../helpers/airlinePolicyPage').build(airline, req.query.currency),
      relatedStories: await require('../helpers/airlinePromotions').stories(airline).catch(() => []),
      familyPhotos: require('../helpers/familyPhotos')(airline.slug),
      airlineStoreProducts: await require('../helpers/airlinePromotions').products().catch(() => []),
      airline,
      reviews: await require('../models/review').find({$or: [
        {airline: airline._id}, {_id: {$in: airline.reviews || []}}
      ]}).sort({createdAt: -1}).limit(50).populate('author', 'username name').lean(),
      slug,
      link,

      // ✅ Structured data
      jsonLd,

      ImprovedPetPolicySummary:
        airline.ImprovedPetPolicySummary || 'No pet policy summary available.',

      // SEO Metadata
      title: `${airlineName} Pet Policy | PetVoyage`,
      metaDescription: `Review the pet travel policy for ${airlineName}. See if your pet can fly in the cabin, cargo, or as a service animal.`,
      metaKeywords: `${airlineName} pet policy, fly with pets ${airlineName}, ${airlineName} cabin cargo pet rules`,
      ogTitle: `${airlineName} Pet Policy`,
      ogDescription: `Everything you need to know about flying with pets on ${airlineName}. Updated airline regulations and pet travel rules.`,
      ogImage,
      ogUrl: link,
      twitterTitle: `Pet Travel with ${airlineName}`,
      twitterDescription: `See ${airlineName}'s rules for pets flying in cabin, cargo, or as service animals.`,
      twitterImage: ogImage,

      // Pet-related data (unchanged)
      microchipMap: {},
      healthCertificateMap: {},
      logo: {},
      inCargoAnimals: {},
      inCompartmentAnimals: {},
      dangerousBreeds: {},
      brachycephalic: {},
      serviceAnimals: {},
      esAnimals: {},
      petShipping: {},
      healthVaccinations: {},
      dangerousBreedList: {},
      brachycephalicBreedList: {},
      inCompartmentDetails: {},
      inCargoDetails: {},
      serviceAnimalDetails: {},
      carrierCargoDetails: {},
      carrierCompartmentDetails: {},
      esaDetails: {}
    });
  } catch (error) {
    console.error("Error fetching airline:", error);
    res.status(500).send("Server Error");
  }
});


module.exports = router;
