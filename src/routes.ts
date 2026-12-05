import { type RouteConfig, index, route } from '@react-router/dev/routes';



// Mirrors the former <Routes> tree in App.tsx. In framework mode RR7 code-splits
// each route module automatically (no manual React.lazy needed).
export default [
  index('pages/Home.tsx'),

  // Services
  route('services', 'pages/Services.tsx'),
  route('services/interlocking-barrie', 'pages/services/Interlocking.tsx'),
  route('interlocking-barrie', 'pages/InterlockingBarrieAds.tsx'),
  route('services/retaining-walls-barrie', 'pages/services/RetainingWalls.tsx'),
  route('retaining-walls-barrie', 'pages/RetainingWallsBarrieAds.tsx'),
  route('services/landscape-design-barrie', 'pages/services/LandscapeDesign.tsx'),
  route('landscape-design-barrie', 'pages/LandscapeDesignBarrieAds.tsx'),
  route('services/composite-decking-barrie', 'pages/services/CompositeDecking.tsx'),
  route('composite-decking-barrie', 'pages/CompositeDeckingBarrieAds.tsx'),
  route('paver-patios', 'pages/PaverPatioBarrieAds.tsx'),
  // Data-driven Barrie money pages (src/data/barrieServices.ts). Static routes win — over services/:slug; scripts/check-barrie-services.ts keeps the slugs disjoint.
  route('services/interlocking-driveways-barrie', 'pages/services/barrie/InterlockingDriveways.tsx'),
  route('services/porcelain-patios-barrie', 'pages/services/barrie/PorcelainPatios.tsx'),
  route('services/outdoor-kitchens-barrie', 'pages/services/barrie/OutdoorKitchens.tsx'),
  route('services/front-entrance-landscaping-barrie', 'pages/services/barrie/FrontEntranceLandscaping.tsx'),
  route('services/landscape-maintenance-barrie', 'pages/services/barrie/LandscapeMaintenance.tsx'),
  route('services/seasonal-cleanup-barrie', 'pages/services/barrie/SeasonalCleanup.tsx'),
  route('services/:slug', 'pages/services/ServiceLocation.tsx'),

  // Core pages
  route('about', 'pages/About.tsx'),
  route('about/yorkis-estevez', 'pages/AuthorProfile.tsx'),
  route('faq', 'pages/Faq.tsx'),
  route('service-areas', 'pages/ServiceAreas.tsx'),
  route('portfolio', 'pages/Portfolio.tsx'),
  route('portfolio/:slug', 'pages/ProjectDetail.tsx'),
  route('contact', 'pages/Contact.tsx'),
  route('thank-you', 'pages/ThankYou.tsx'),
  route('reviews', 'pages/Reviews.tsx'),
  route('resources', 'pages/Resources.tsx'),
  // Outdoor Construction Library — topic hubs over /resources posts (src/data/library.ts).
  route('library', 'pages/library/LibraryHub.tsx'),
  route('library/:section', 'pages/library/LibrarySection.tsx'),

  // Process
  route('process', 'pages/ProcessPage.tsx'),
  route('process/consultation', 'pages/process/Consultation.tsx'),
  route('process/site-assessment', 'pages/process/SiteAssessment.tsx'),
  route('process/3d-design', 'pages/process/Design3D.tsx'),
  route('process/material-selection', 'pages/process/MaterialSelection.tsx'),
  route('process/construction', 'pages/process/Construction.tsx'),
  route('process/completion', 'pages/process/Completion.tsx'),

  // Lead / cost
  route('buyers-guide', 'pages/BuyersGuide.tsx'),
  route('cost-estimator', 'pages/CostEstimator.tsx'),
  // The 3D deck designer is the owner's private tool (owner decision 2026-11-11: "local only"). netlify.toml builds the
  // live site with GM_DECKCRAFT_ROUTE=off, so production has no /deck-designer page and ships none of its code;
  // `npm run dev`, local builds and the DeckCraft e2e build keep it. Visitors price decks in the cost estimator.
  ...(process.env.GM_DECKCRAFT_ROUTE !== 'off' ? [route('deck-designer', 'pages/DeckDesigner.tsx')] : []),
  route('cost-guide', 'pages/CostGuide.tsx'),
  route('cost-guide/thank-you', 'pages/CostGuideThankYou.tsx'),
  route('book', 'pages/Book.tsx'),

  // Tier landing pages
  route('patios-barrie', 'pages/PatiosBarrie.tsx'),
  route('outdoor-living-barrie', 'pages/OutdoorLivingBarrie.tsx'),
  route('premium-patio-rebuild-barrie', 'pages/PremiumPatioRebuildBarrie.tsx'),
  route('sloped-backyard-solutions-barrie', 'pages/SlopedBackyardSolutionsBarrie.tsx'),
  route('full-backyard-transformations-barrie', 'pages/FullBackyardTransformationsBarrie.tsx'),
  route('luxury-landscape-barrie', 'pages/LuxuryLandscapeBarrie.tsx'),

  // Legal
  route('privacy', 'pages/Privacy.tsx'),
  route('terms', 'pages/Terms.tsx'),

  // Blog posts
  route('resources/why-patios-sink-barrie', 'pages/blog/WhyPatiosSink.tsx'),
  route('resources/clear-stone-vs-granular-a-base', 'pages/blog/ClearStoneVsGranularA.tsx'),
  route('resources/timbertech-vs-wood-decking-ontario', 'pages/blog/TimberTechVsWood.tsx'),
  route('resources/retaining-wall-guide-simcoe-county', 'pages/blog/RetainingWallGuide.tsx'),
  route('resources/how-to-choose-landscaping-contractor-barrie', 'pages/blog/ChoosingContractor.tsx'),
  route('resources/unilock-vs-techo-bloc-vs-permacon', 'pages/blog/PaverComparison.tsx'),
  route('resources/outdoor-kitchen-planning-guide', 'pages/blog/OutdoorKitchenGuide.tsx'),
  route('resources/landscape-lighting-guide-barrie', 'pages/blog/LandscapeLightingGuide.tsx'),
  route('resources/winter-damage-prevention-interlocking', 'pages/blog/WinterDamagePrevention.tsx'),
  route('resources/backyard-renovation-roi-ontario', 'pages/blog/BackyardROI.tsx'),
  route('resources/fire-pit-regulations-barrie', 'pages/blog/FirePitRegulations.tsx'),
  route('resources/fire-pit-cost-barrie-with-permits', 'pages/blog/FirePitCostBarrieWithPermits.tsx'),
  route('resources/landscaping-cost-guide-barrie', 'pages/blog/LandscapingCostGuide.tsx'),
  route('resources/hidden-costs-cheap-landscaping', 'pages/blog/HiddenCostsCheapLandscaping.tsx'),
  route('resources/interlocking-patio-cost-ontario', 'pages/blog/PatioCostFactors.tsx'),
  route('resources/interlocking-cost-barrie', 'pages/blog/InterlockingCostBarrie.tsx'),
  route('resources/best-time-install-patio-ontario', 'pages/blog/BestTimeInstallPatio.tsx'),
  route('resources/landscape-permits-barrie-simcoe', 'pages/blog/PermitsBylawsBarrie.tsx'),
  route('resources/pool-deck-materials-ontario', 'pages/blog/PoolDeckMaterials.tsx'),
  route('resources/paver-walkway-cost-barrie', 'pages/blog/PaverWalkwayCostBarrie.tsx'),
  route('resources/polymeric-sand-vs-regular-sand-patio', 'pages/blog/PolymericSandVsRegularSandPatio.tsx'),
  route('resources/interlocking-driveway-lifespan-ontario', 'pages/blog/InterlockingDrivewayLifespanOntario.tsx'),
  route('resources/best-pavers-pool-deck-simcoe-county', 'pages/blog/BestPaversPoolDeckSimcoeCounty.tsx'),
  route('resources/concrete-vs-interlocking-patio-barrie', 'pages/blog/ConcreteVsInterlockingPatioBarrie.tsx'),
  route('resources/natural-stone-vs-pavers-barrie', 'pages/blog/NaturalStoneVsPaversBarrie.tsx'),
  route('resources/outdoor-living-planning-innisfil', 'pages/blog/OutdoorLivingPlanningInnisfil.tsx'),
  route('resources/retaining-wall-cost-oro-medonte', 'pages/blog/RetainingWallCostOroMedonte.tsx'),
  route('resources/retaining-wall-engineer-required-ontario', 'pages/blog/RetainingWallEngineerRequiredOntario.tsx'),
  route('resources/backyard-drainage-solutions-barrie', 'pages/blog/BackyardDrainageSolutionsBarrie.tsx'),
  route('resources/best-month-landscaping-project-barrie', 'pages/blog/BestMonthLandscapingProjectBarrie.tsx'),
  route('resources/spring-cleanup-checklist-barrie', 'pages/blog/SpringCleanupChecklistBarrie.tsx'),
  route('resources/composite-decking-maintenance-ontario', 'pages/blog/CompositeDeckingMaintenanceOntario.tsx'),
  route('resources/failing-interlocking-patio-signs-barrie', 'pages/blog/FailingInterlockingPatioSignsBarrie.tsx'),
  route('resources/outdoor-lighting-design-mistakes', 'pages/blog/OutdoorLightingDesignMistakes.tsx'),
  route('resources/pergola-vs-pavilion-vs-gazebo-barrie', 'pages/blog/PergolaVsPavilionVsGazeboBarrie.tsx'),
  route('resources/permacon-pavers-honest-review-2026', 'pages/blog/PermaconPaversHonestReview2026.tsx'),
  route('resources/landscaper-quote-excavation-line-item', 'pages/blog/LandscaperQuoteExcavationLineItem.tsx'),
  route('resources/sodding-vs-seeding-simcoe-county', 'pages/blog/SoddingVsSeedingSimcoeCounty.tsx'),
  route('resources/heated-driveway-worth-it-barrie', 'pages/blog/HeatedDrivewayWorthItBarrie.tsx'),
  route('resources/backyard-entertaining-wasaga-beach', 'pages/blog/BackyardEntertainingWasagaBeach.tsx'),
  route('resources/hpb-vs-limestone-screenings-barrie', 'pages/blog/HpbVsLimestoneScreeningsBarrie.tsx'),

  route('resources/best-pavers-ontario-winters', 'pages/blog/BestPaversOntarioWinters.tsx'),
  route('resources/front-steps-heaving-barrie', 'pages/blog/FrontStepsHeavingBarrie.tsx'),
  route('resources/geogrid-retaining-wall-explained', 'pages/blog/GeogridRetainingWallExplained.tsx'),
        route('resources/outdoor-kitchen-gas-electrical-ontario', 'pages/blog/OutdoorKitchenGasElectricalOntario.tsx'),
  // BEGIN PORCELAIN PUBLICATION
  route('resources/before-you-buy-porcelain-for-your-patio-settle-these-five-details', 'pages/blog/porcelain-scheduled/before-you-buy-porcelain-for-your-patio-settle-these-five-details.tsx'),
  route('resources/a-porcelain-installation-brief-your-trade-partner-can-actually-price', 'pages/blog/porcelain-scheduled/a-porcelain-installation-brief-your-trade-partner-can-actually-price.tsx'),
  route('resources/planning-a-porcelain-patio-for-next-spring-what-to-decide-this-winter', 'pages/blog/porcelain-scheduled/planning-a-porcelain-patio-for-next-spring-what-to-decide-this-winter.tsx'),
  route('resources/who-supplies-what-on-a-porcelain-project', 'pages/blog/porcelain-scheduled/who-supplies-what-on-a-porcelain-project.tsx'),
  route('resources/a-porcelain-sample-is-only-part-of-the-decision', 'pages/blog/porcelain-scheduled/a-porcelain-sample-is-only-part-of-the-decision.tsx'),
  // END PORCELAIN PUBLICATION
  route('resources/porcelain-vs-concrete-pavers-barrie', 'pages/blog/PorcelainVsConcretePaversBarrie.tsx'),
    route('resources/retaining-wall-permit-barrie', 'pages/blog/RetainingWallPermitBarrie.tsx'),
  route('resources/patio-heater-vs-firepit-vs-fireplace', 'pages/blog/PatioHeaterVsFirepitVsFireplace.tsx'),
  route('resources/how-to-read-landscape-quote', 'pages/blog/HowToReadLandscapeQuote.tsx'),
  route('resources/stamped-concrete-vs-interlocking-barrie', 'pages/blog/StampedConcreteVsInterlockingBarrie.tsx'),
  
  // Locations
  route('locations/barrie', 'pages/locations/Barrie.tsx'),
  route('locations/innisfil', 'pages/locations/Innisfil.tsx'),
  route('locations/oro-medonte', 'pages/locations/OroMedonte.tsx'),
  route('locations/springwater', 'pages/locations/Springwater.tsx'),
  route('locations/alliston', 'pages/locations/Alliston.tsx'),
  route('locations/angus', 'pages/locations/Angus.tsx'),
  route('locations/keswick', 'pages/locations/Keswick.tsx'),
  route('locations/thornton', 'pages/locations/Thornton.tsx'),
  route('locations/elmvale', 'pages/locations/Elmvale.tsx'),
  route('locations/stayner', 'pages/locations/Stayner.tsx'),
  route('locations/:slug', 'pages/locations/LocationLanding.tsx'),

  route('*', 'pages/NotFound.tsx'),
] satisfies RouteConfig;
