// models/User.js
const mongoose = require('mongoose');
const Schema = mongoose.Schema;

/** Sub-doc: saved itineraries shown on the user's dashboard */
const SavedItinerarySchema = new Schema({
  airlineId:    { type: Schema.Types.ObjectId, ref: 'Airline' },
  airlineName:  String,
  airlineCode:  String,
  airlineSlug:  String,
  petPolicyURL: String,
  country:      String,
  petType:      String,
  deletedAt:    Date,
  html:         String,  // server-rendered itinerary HTML
  hash:         String,  // for dedupe (airline+country+petType)
  createdAt:    { type: Date, default: Date.now }
}, { _id: true });

/** Sub-doc: uploaded documents (e.g., rabies certificate) */
const UploadedDocSchema = new Schema({
  name: String,
  url: String,               // file path or Cloudinary/S3 URL
  uploadedAt: { type: Date, default: Date.now },
}, { _id: true });

const userSchema = new mongoose.Schema({
  googleId: { type: String },
  facebookId: { type: String, unique: true, sparse: true },

   // 🔐 For local email/password users
  passwordHash: { type: String },   // not required (OAuth users won't have it)
  displayName: { type: String, required: true },
  email: { type: String, required: true, unique: true },

  researchPlans: { type: [new Schema({ deletedAt: Date, origin: String, destination: String, destinationCity: String, destinationAirport: String, flightNumber: String, petType: String, departureDate: String, returnDate: String, departureCity: String, departureAirport: String, departureConfirmed: Boolean, departureMismatchConfirmed: Boolean, departureSource: String, airlineId: String, transit: String, generatedPlan: {type: Schema.Types.Mixed}, createdAt: { type: Date, default: Date.now } })], default: [] },

  savedItineraries: { type: [SavedItinerarySchema], default: [] },

  role: {
    type: String,
    enum: ['user', 'vendor', 'admin'],
    default: 'user'
  },

  savedRegulations: [{
  type: Schema.Types.ObjectId,
  ref: 'CountryPetRegulation'   // ⬅️ NOT 'Regulation'
}],
  savedFlightRegulations: [{ type: Schema.Types.ObjectId, ref: 'Airline' }],
  savedStories: [{ type: Schema.Types.ObjectId, ref: 'Story' }], // optional name
  favoriteStories: [{ type: Schema.Types.ObjectId, ref: 'Story' }], // ✅ add this
  favoriteAirlines: [{
    airlineId: { type: Schema.Types.ObjectId, ref: 'Airline' },
    link: String,
    airlineCode: String,
    airlineName: String,
    petPolicyURL: String,
    petPolicySummary: String,
    slug: String,
  }],

  uploadedDocs: { type: [UploadedDocSchema], default: [] },

  toDoList: {
    type: Map,
    of: [String],
    default: {
      "To-Do": [],
      "in-progress": [],
      "completed": [],
    },
  },
}, { timestamps: true });






// Optional Google identity: email-only accounts omit this field.
userSchema.index({googleId:1},{unique:true,sparse:true,name:'googleId_unique_guard'});
module.exports = mongoose.model('User', userSchema);
