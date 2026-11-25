// File: routes/countryRegulationList.js
const express = require('express');
const router = express.Router();
const CountryRegulation = require("../models/countryPetRegulationList");

// ✅ Import your middleware FILE (not folder)
// If your middleware is at: /middleware.js -> use "../middleware"
// If your middleware is at: /middleware/index.js -> use "../middleware"
const mw = require('../middleware'); // <-- CHANGE THIS PATH if needed

/* ---------------- Helpers ---------------- */
function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function slugKey(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* ---------------- LIST PAGE ---------------- */
router.get('/getCountryRegulationList', async (req, res) => {
  try {
    const countryDocs = await CountryRegulation.find({}, 'destinationCountry regulationsByPetType').lean();
    const countryLinks = countryDocs
      .filter(doc => String(doc.destinationCountry || '').trim())
      .map(doc => ({
        country: doc.destinationCountry.trim(),
        pets: Object.keys(doc.regulationsByPetType || {})
          .filter(key => !key.startsWith('$_') && slugKey(key))
          .map(key => ({ label: key, slug: slugKey(key) }))
      }))
      .filter(doc => doc.pets.length)
      .sort((a, b) => a.country.localeCompare(b.country));
    const countries = [...new Set(countryLinks.map(doc => doc.country))];
    console.log("[LOG] Retrieved countries for dropdown:", countries);

    res.render('regulations/countryRegulationList', {
      countries,
      countryLinks,
      title: 'Country Pet Import Rules | PetVoyage',
      metaDescription: 'Select a country to view pet import and export requirements. Get current regulations for cats, dogs, and other pets.',
      metaKeywords: 'pet import rules, pet travel by country, international pet policies, pet export rules, dog cat travel regulations',
      ogTitle: 'Pet Travel Regulations by Country',
      ogDescription: 'Use PetVoyage to find country-specific rules for pet import, export, vaccinations, and more.',
      ogUrl: 'https://www.petvoyage.ai/getCountryRegulationList',
      ogImage: '/images/catanddog.jpg',
      twitterTitle: 'Pet Travel Rules by Country | PetVoyage',
      twitterDescription: 'Browse country-specific pet travel regulations including microchip, certification, vaccination, and quarantine rules.',
      twitterImage: '/images/catanddog.jpg'
    });
  } catch (err) {
    console.error("[ERROR] Failed to fetch country list:", err);
    res.status(500).send("Server Error");
  }
});

/* ---------------- SHOW COUNTRY ---------------- */
/**
 * ✅ Attach Ads middleware HERE so showCountry.ejs has:
 *   - res.locals.getAd()
 *   - res.locals.adsByPlacement
 *
 * If attachAds is not mounted, getAd will be undefined and nothing renders.
 */
/* ---------------- SHOW COUNTRY ---------------- */
/**
 * ✅ Attach Ads middleware HERE so showCountry.ejs has:
 *   - res.locals.getAd()
 *   - res.locals.adsByPlacement
 */
router.get('/country/:country', mw.attachAds, async (req, res) => {
  try {
    // ✅ decode + trim to avoid mismatch from URL encoding
    const rawParam = req.params.country || '';
    const countryParam = decodeURIComponent(rawParam).trim();

    const selectedPetTypeRaw = typeof req.query.petType === 'string' ? req.query.petType.trim() : '';
    const allPets = !selectedPetTypeRaw || selectedPetTypeRaw === 'all';

    // ✅ case-insensitive exact match
    const regulations = await CountryRegulation.findOne({
      destinationCountry: new RegExp(`^${escapeRegex(countryParam)}$`, 'i')
    }).lean();

    if (!regulations) {
      console.error("[ERROR] No regulations found for:", countryParam);
      return res.status(404).send('Country regulations not found.');
    }

    // Strip any transient keys (your existing cleanup)
    if (typeof regulations.regulationsByPetType === 'object' && regulations.regulationsByPetType) {
      regulations.regulationsByPetType = Object.fromEntries(
        Object.entries(regulations.regulationsByPetType).filter(([key]) => !key.startsWith('$_'))
      );
    }

    const petEntries = Object.entries(regulations.regulationsByPetType || {});
    if (petEntries.length === 0) {
      return res.status(404).send('No pet types available for this country.');
    }

    // Build a slug->originalKey map
    const petSlugToKey = {};
    petEntries.forEach(([k]) => { petSlugToKey[slugKey(k)] = k; });

    // Resolve requested pet; fall back to first
    const defaultPetKey = petEntries[0][0];
    const requestedSlug = slugKey(selectedPetTypeRaw) || slugKey(defaultPetKey);
    const petKey = allPets ? defaultPetKey : require('../helpers/countryPetSelection').resolve(regulations, selectedPetTypeRaw);
    if (!petKey) return res.status(404).send('This animal category is not available for this country. Please choose a listed pet type.');

    const petLabel = allPets ? 'All pet types' : String(petKey || '').trim();

    // ✅ Canonical URL should always use the slug version (lowercase, hyphenated)
    const canonicalPetType = slugKey(petKey);

    if ((!allPets && selectedPetTypeRaw !== canonicalPetType) || countryParam !== regulations.destinationCountry) {
      const safeCountryRedirect = regulations.destinationCountry;
      return res.redirect(
        301,
        `/country/${encodeURIComponent(safeCountryRedirect)}${allPets ? '' : '?petType=' + encodeURIComponent(canonicalPetType)}`
      );
    }

    // Per-pet details for your cards
    const details = (regulations.regulationsByPetType && regulations.regulationsByPetType[petKey]) || {};

    // Filter origin requirements by appliesTo (match on slug)
    const originReqs = [];
    const allOrigin = regulations.originRequirements || {};
    for (const [key, val] of Object.entries(allOrigin)) {
      const list = Array.isArray(val?.appliesTo) ? val.appliesTo.map(slugKey) : [];
      const applies = require('../helpers/countryPetSelection').appliesTo(regulations, petKey, list);
      if (applies) {
        originReqs.push({
          key,
          details: val?.details || '',
          appliesTo: list
        });
      }
    }

    // ✅ Always use canonical base URL (avoid http behind proxy)
    const safeCountry = regulations.destinationCountry;
    const baseUrl = (process.env.BASE_URL || 'https://www.petvoyage.ai').replace(/\/+$/, '');

    // ✅ Canonical/OG URL for this exact country+petType canonical combo
    const pageUrl = `${baseUrl}/country/${encodeURIComponent(safeCountry)}${allPets ? '' : '?petType=' + encodeURIComponent(canonicalPetType)}`;

    // ✅ Make OG/Twitter images absolute
    const ogImage = `${baseUrl}/images/catanddog.jpg`;

    // ✅ Build JSON-LD structured data (Article schema)
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": `Pet Travel Requirements for ${safeCountry} - ${petLabel}`,
      "description": `Explore ${petLabel} travel requirements for ${safeCountry}, including import rules, documentation, and vaccination policies.`,
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": pageUrl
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
          "url": `${baseUrl}/images/PetVoyageLogo.png`
        }
      },
      "image": ogImage,
      "dateModified": new Date(
        regulations.updatedAt || regulations.createdAt || Date.now()
      ).toISOString()
    };

    // -----------------------------
    // ✅ Load uploaded PDFs for this country (agent_uploaded_sources)
    // -----------------------------
    let uploadedPdfs = [];
    try {
      // Try to use mongoose connection if available
      let mongoose;
      try { mongoose = require("mongoose"); } catch {}
      const db = mongoose?.connection?.db;

      if (db) {
        const rows = await db.collection("agent_uploaded_sources")
          .find({ countryName: safeCountry })
          .project({ extractedText: 0 })
          .sort({ createdAt: -1 })
          .limit(50)
          .toArray();

        uploadedPdfs = (rows || []).map(r => {
          const rel = String(r.publicUrl || "");
          const absolute =
            rel.startsWith("http://") || rel.startsWith("https://")
              ? rel
              : `${baseUrl}${rel.startsWith("/") ? "" : "/"}${rel}`;

          return {
            id: r._id?.toString?.(),
            filename: r.filename,
            publicUrl: absolute,
            createdAt: r.createdAt,
            auditId: r.auditId || null
          };
        });
      }
    } catch (e) {
      console.warn("[WARN] Failed to load uploaded PDFs:", e?.message || e);
    }

    const seoData = {
      airlineReviews: await require('../models/review').find({destinationCountry:safeCountry})
        .sort({createdAt:-1}).limit(20).populate('airline', 'name slug').populate('author', 'username name').lean(),
      relatedStories: await require('../helpers/relatedStories')({country:safeCountry}).catch(() => []),
      regulations,

      // ✅ IMPORTANT: send the Mongo _id so your Save button can POST it
      regulationId: regulations._id,

      // for UI controls (tabs/dropdowns)
      petTypes: petEntries.map(([k]) => ({ key: k, slug: slugKey(k) })),
      selectedPetType: allPets ? null : petKey,
      allPets,

      // what your EJS cards need
      details,
      originReqs,

      // ✅ Uploaded PDF links for frontend display
      uploadedPdfs,

      // ✅ Structured data for head partial
      jsonLd,

      title: `Pet Travel Requirements for ${safeCountry} - ${petLabel}`,
      metaDescription: `Explore ${petLabel} travel requirements for ${safeCountry}, including import rules, documentation, and vaccination policies.`,
      metaKeywords: `${safeCountry} pet travel ${petLabel}, import ${petLabel} ${safeCountry}, ${safeCountry} pet rules, travel with ${petLabel}, pet documentation ${safeCountry}`,
      ogTitle: `Pet Import Regulations for ${safeCountry} - ${petLabel}`,
      ogDescription: `Get pet import/export regulations for ${petLabel} traveling to ${safeCountry}.`,
      ogUrl: pageUrl,
      canonicalUrl: pageUrl,
      ogImage: ogImage,
      twitterTitle: `Bringing Your ${petLabel} to ${safeCountry}?`,
      twitterDescription: `Learn the latest ${petLabel} travel requirements for ${safeCountry}.`,
      twitterImage: ogImage
    };

    console.log("[SEO] Rendering showCountry with:", {
      country: safeCountry,
      selectedPetType: petKey,
      canonicalPetType,
      petTypes: seoData.petTypes.map(p => p.key),
      originReqsCount: originReqs.length,
      regulationId: String(regulations._id),
      hasGetAd: typeof res.locals.getAd === 'function',
      placements: Object.keys(res.locals.adsByPlacement || {}),
      uploadedPdfsCount: uploadedPdfs.length
    });

    return res.render('regulations/showCountry', seoData);
  } catch (err) {
    console.error("[ERROR] Failed to fetch country regulation:", err);
    return res.status(500).send("Server Error");
  }
});





module.exports = router;
