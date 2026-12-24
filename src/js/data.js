// Authoritative business data, 11 vehicles (40 base tariffs), 5 Telangana tour packages, 5 FAQs, and single booking state
    /* =========================================================================
       AUTHORITATIVE VERIFIED TARIFF DATA (40 ENTRIES — DO NOT MODIFY RATES)
       15 local car packages + 8 local tempo/urbania/bus packages + 17 outstation rates
       ========================================================================= */
    const VEHICLES = [
      {
        id: 'sedan',
        category: 'cars',
        name: 'Sedan',
        capacity: 5,
        seatingLabel: '5 Seater',
        image: '/assets/images/fleet-sedan.webp',
        outImage: '/assets/images/fleet-sedan.webp',
        fleetImage: '/assets/images/fleet-sedan.webp',
        alt: 'White Maruti Suzuki Dzire 5-seater executive sedan in Hyderabad',
        useCase: 'City rides, airport pickups, solo and corporate travel.',
        localPackages: [
          { id: '4h40k', label: '4 Hrs / 40 Km', price: 1599 },
          { id: '6h60k', label: '6 Hrs / 60 Km', price: 2199 },
          { id: '8h80k', label: '8 Hrs / 80 Km', price: 2799 },
          { id: '10h100k', label: '10 Hrs / 100 Km', price: 3199 },
          { id: '12h120k', label: '12 Hrs / 120 Km', price: 3999 }
        ],
        extraKm: 15,
        extraHr: 150,
        outstationMode: 'single',
        outstationRate: 14,
        outstationNonAc: null,
        outstationAc: null
      },
      {
        id: 'ertiga',
        category: 'cars',
        name: 'Ertiga',
        capacity: 7,
        seatingLabel: '7 Seater',
        image: '/assets/images/fleet-ertiga.webp',
        outImage: '/assets/images/fleet-ertiga.webp',
        fleetImage: '/assets/images/fleet-ertiga.webp',
        alt: 'White Maruti Suzuki Ertiga 7-seater family MPV in Hyderabad',
        useCase: 'Family city outings, railway transfers and weekend trips.',
        localPackages: [
          { id: '4h40k', label: '4 Hrs / 40 Km', price: 1999 },
          { id: '6h60k', label: '6 Hrs / 60 Km', price: 2799 },
          { id: '8h80k', label: '8 Hrs / 80 Km', price: 3499 },
          { id: '10h100k', label: '10 Hrs / 100 Km', price: 4199 },
          { id: '12h120k', label: '12 Hrs / 120 Km', price: 4999 }
        ],
        extraKm: 20,
        extraHr: 200,
        outstationMode: 'single',
        outstationRate: 18,
        outstationNonAc: null,
        outstationAc: null
      },
      {
        id: 'crysta',
        category: 'cars',
        name: 'Innova Crysta',
        capacity: 8,
        seatingLabel: '8 Seater',
        image: '/assets/images/fleet-innova-crysta.webp',
        outImage: '/assets/images/fleet-innova-crysta.webp',
        fleetImage: '/assets/images/fleet-innova-crysta.webp',
        alt: 'Pearl white Toyota Innova Crysta 8-seater executive MPV in Hyderabad',
        useCase: 'Executive travel, highway family comfort and corporate guests.',
        localPackages: [
          { id: '4h40k', label: '4 Hrs / 40 Km', price: 3499 },
          { id: '6h60k', label: '6 Hrs / 60 Km', price: 3999 },
          { id: '8h80k', label: '8 Hrs / 80 Km', price: 4499 },
          { id: '10h100k', label: '10 Hrs / 100 Km', price: 5499 },
          { id: '12h120k', label: '12 Hrs / 120 Km', price: 6499 }
        ],
        extraKm: 25,
        extraHr: 300,
        outstationMode: 'single',
        outstationRate: 25,
        outstationNonAc: null,
        outstationAc: null
      },
      {
        id: 'tempo_12',
        category: 'tempo',
        name: '12 Seater Tempo',
        capacity: 12,
        seatingLabel: '12 Seater',
        image: '/assets/images/loc-tempo-12.webp',
        outImage: '/assets/images/out-tempo-12.webp',
        outNonAcImage: '/assets/images/out-nonac-tempo-12.webp',
        fleetImage: '/assets/images/loc-tempo-12.webp',
        alt: 'White 12-seater tempo traveller',
        useCase: 'Small group outings, family pilgrimages and weekend tours.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 8500 }],
        extraKm: 30,
        extraHr: null,
        outstationMode: 'dual',
        outstationRate: null,
        outstationNonAc: 28,
        outstationAc: 30
      },
      {
        id: 'tempo_16',
        category: 'tempo',
        name: '16 Seater Tempo',
        capacity: 16,
        seatingLabel: '16 Seater',
        image: '/assets/images/loc-tempo-16.webp',
        outImage: '/assets/images/out-tempo-16.webp',
        outNonAcImage: '/assets/images/fl-tempo-16.webp',
        fleetImage: '/assets/images/fl-tempo-16.webp',
        alt: 'White 16-seater tempo traveller',
        useCase: 'Extended family travel, team offsites and temple circuits.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 11500 }],
        extraKm: 35,
        extraHr: null,
        outstationMode: 'dual',
        outstationRate: null,
        outstationNonAc: 33,
        outstationAc: 35
      },
      {
        id: 'urbania_12',
        category: 'urbania',
        name: '12 Seater Urbania',
        capacity: 12,
        seatingLabel: '12 Seater Urbania',
        image: '/assets/images/fleet-urbania-12.webp',
        outImage: '/assets/images/fleet-urbania-12.webp',
        fleetImage: '/assets/images/fleet-urbania-12.webp',
        alt: 'Metallic grey 12-seater Force Urbania luxury passenger van',
        useCase: 'Premium corporate group travel, VIP guests and luxury tours.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 13500 }],
        extraKm: null,
        extraHr: null,
        outstationMode: 'ac_only',
        outstationRate: null,
        outstationNonAc: null,
        outstationAc: 40
      },
      {
        id: 'urbania_15',
        category: 'urbania',
        name: '15 Seater Urbania',
        capacity: 15,
        seatingLabel: '15 Seater Urbania',
        image: '/assets/images/fleet-urbania-15.webp',
        outImage: '/assets/images/fleet-urbania-15.webp',
        fleetImage: '/assets/images/fleet-urbania-15.webp',
        alt: 'Deep blue 15-seater Force Urbania DX luxury passenger van',
        useCase: 'Executive group delegations, luxury family holidays and events.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 16500 }],
        extraKm: null,
        extraHr: null,
        outstationMode: 'ac_only',
        outstationRate: null,
        outstationNonAc: null,
        outstationAc: 45
      },
      {
        id: 'bus_22',
        category: 'buses',
        name: '22 Seater Bus',
        capacity: 22,
        seatingLabel: '22 Seater',
        image: '/assets/images/loc-bus-22.webp',
        outImage: '/assets/images/out-bus-22.webp',
        outNonAcImage: '/assets/images/out-nonac-bus-22.webp',
        fleetImage: '/assets/images/fl-bus-22.webp',
        alt: 'Modern white 22-seater mini coach bus',
        useCase: 'Mid-sized corporate teams, wedding guests and group excursions.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 13500 }],
        extraKm: 45,
        extraHr: null,
        outstationMode: 'dual',
        outstationRate: null,
        outstationNonAc: 43,
        outstationAc: 45
      },
      {
        id: 'bus_28',
        category: 'buses',
        name: '28 Seater Bus',
        capacity: 28,
        seatingLabel: '28 Seater',
        image: '/assets/images/loc-bus-28.webp',
        outImage: '/assets/images/out-bus-28.webp',
        outNonAcImage: '/assets/images/loc-bus-28.webp',
        fleetImage: '/assets/images/fl-bus-28.webp',
        alt: 'Modern white 28-seater tourist coach bus',
        useCase: 'College trips, wedding shuttles and multi-family group tours.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 15500 }],
        extraKm: 50,
        extraHr: null,
        outstationMode: 'dual',
        outstationRate: null,
        outstationNonAc: 45,
        outstationAc: 50
      },
      {
        id: 'bus_40',
        category: 'buses',
        name: '40 Seater Bus',
        capacity: 40,
        seatingLabel: '40 Seater',
        image: '/assets/images/loc-bus-40.webp',
        outImage: '/assets/images/out-bus-40.webp',
        outNonAcImage: '/assets/images/loc-bus-40.webp',
        fleetImage: '/assets/images/out-bus-40.webp',
        alt: 'Modern white 40-seater charter coach bus',
        useCase: 'Large weddings, institutional outings and intercity group travel.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 19000 }],
        extraKm: 60,
        extraHr: null,
        outstationMode: 'dual',
        outstationRate: null,
        outstationNonAc: 55,
        outstationAc: 60
      },
      {
        id: 'bus_50',
        category: 'buses',
        name: '50 Seater Bus',
        capacity: 50,
        seatingLabel: '50 Seater',
        image: '/assets/images/loc-bus-50.webp',
        outImage: '/assets/images/out-bus-50.webp',
        outNonAcImage: '/assets/images/out-nonac-bus-50.webp',
        fleetImage: '/assets/images/fl-bus-50.webp',
        alt: 'Modern white 50-seater full-size charter coach bus',
        useCase: 'Large-scale events, conferences, weddings and group charters.',
        localPackages: [{ id: '8h80k', label: '8 Hrs / 80 Km', price: 21500 }],
        extraKm: 65,
        extraHr: null,
        outstationMode: 'dual',
        outstationRate: null,
        outstationNonAc: 60,
        outstationAc: 65
      }
    ];

    const PACKAGES_DATA = [
      {
        id: 'srisailam',
        name: 'Srisailam',
        region: 'Pilgrimage',
        tripType: 'outstation',
        defaultDays: '1',
        subtitle: 'Mallikarjuna Jyotirlinga & Nallamala Hills',
        desc: 'Mallikarjuna Jyotirlinga temple, Nallamala forest hills and Krishna reservoir.',
        image: '/assets/images/tour-srisailam.webp',
        alt: 'Srisailam Nallamala hills, Krishna river reservoir dam and temple gopuram',
        note: 'Tolls, parking & driver allowance are additional.',
        footerHint: 'Tempo, Urbania or Bus? Ask for rates',
        trips: [
          {
            id: 'one-day',
            label: 'One Day Return Trip',
            days: 1,
            rates: [
              { vehicleId: 'sedan', vehicle: 'Sedan', seats: '5 Seater', price: 7500 },
              { vehicleId: 'ertiga', vehicle: 'Ertiga', seats: '7 Seater', price: 10000 },
              { vehicleId: 'crysta', vehicle: 'Innova Crysta', seats: '8 Seater', price: 14500 }
            ]
          },
          {
            id: 'two-day',
            label: 'Two Days Return Trip',
            days: 2,
            rates: [
              { vehicleId: 'sedan', vehicle: 'Sedan', seats: '5 Seater', price: 9000 },
              { vehicleId: 'ertiga', vehicle: 'Ertiga', seats: '7 Seater', price: 12000 },
              { vehicleId: 'crysta', vehicle: 'Innova Crysta', seats: '8 Seater', price: 18000 }
            ]
          }
        ]
      },
      {
        id: 'yadagirigutta',
        name: 'Yadagirigutta',
        region: 'Pilgrimage',
        tripType: 'outstation',
        defaultDays: '1',
        subtitle: 'Sri Lakshmi Narasimha Swamy Temple',
        desc: 'Hilltop Sri Lakshmi Narasimha Swamy temple and sculpted stone prakaram corridors.',
        image: '/assets/images/tour-yadagirigutta.webp',
        alt: 'Hilltop Yadagirigutta temple gopurams and stone courtyard in morning light',
        note: 'Tolls, parking & driver allowance are additional.',
        footerHint: 'Tempo, Urbania or Bus? Ask for rates',
        trips: [
          {
            id: 'return',
            label: 'Return Trip Package',
            days: 1,
            rates: [
              { vehicleId: 'sedan', vehicle: 'Sedan', seats: '5 Seater', price: 4200 },
              { vehicleId: 'ertiga', vehicle: 'Ertiga', seats: '7 Seater', price: 5400 },
              { vehicleId: 'crysta', vehicle: 'Innova Crysta', seats: '8 Seater', price: 7500 }
            ]
          }
        ]
      },
      {
        id: 'hyderabad-city-tour',
        name: 'Hyderabad City Tour',
        region: 'City & Attractions',
        tripType: 'local',
        defaultDays: '1',
        subtitle: '7 Iconic Monuments & Landmarks',
        desc: 'Golconda Fort, Chowmahalla Palace, Charminar, Salar Jung Museum, Birla Temple, Lumbini Park & Secretariat.',
        image: '/assets/images/tour-hyderabad-city.webp',
        alt: 'Charminar monument and heritage arches in Hyderabad at golden hour',
        itinerary: [
          '1. Golconda Fort',
          '2. Chowmahalla Palace',
          '3. Charminar',
          '4. Salar Jung Museum',
          '5. Birla Temple',
          '6. Lumbini Park',
          '7. Secretariat'
        ],
        note: 'Tolls, parking & driver allowance are additional.',
        footerHint: 'Tempo, Urbania or Bus? Ask for rates',
        trips: [
          {
            id: 'city-tour',
            label: '7 Sightseeing Places Covered',
            days: 1,
            rates: [
              { vehicleId: 'sedan', vehicle: 'Sedan', seats: '5 Seater', price: 3000 },
              { vehicleId: 'ertiga', vehicle: 'Ertiga', seats: '7 Seater', price: 3500 },
              { vehicleId: 'crysta', vehicle: 'Innova Crysta', seats: '8 Seater', price: 6000 }
            ]
          }
        ]
      },
      {
        id: 'ramoji-film-city',
        name: 'Ramoji Film City',
        region: 'City & Attractions',
        tripType: 'local',
        defaultDays: '1',
        subtitle: 'Full-Day Film Studio & Family Park',
        desc: 'Full-day film studio tour, ornate gardens, live shows and family sets.',
        image: '/assets/images/tour-ramoji-film-city.webp',
        alt: 'White elephant statues and terraced Mughal Garden staircase at Ramoji Film City, Hyderabad',
        note: 'Tolls, parking & driver allowance are additional.',
        footerHint: 'Tempo, Urbania or Bus? Ask for rates',
        trips: [
          {
            id: 'day-trip',
            label: 'Full Day Return Package',
            days: 1,
            rates: [
              { vehicleId: 'sedan', vehicle: 'Sedan', seats: '5 Seater', price: 3800 },
              { vehicleId: 'ertiga', vehicle: 'Ertiga', seats: '7 Seater', price: 4500 },
              { vehicleId: 'crysta', vehicle: 'Innova Crysta', seats: '8 Seater', price: 6500 }
            ]
          }
        ]
      },
      {
        id: 'wonderla',
        name: 'Wonderla',
        region: 'City & Attractions',
        tripType: 'local',
        defaultDays: '1',
        subtitle: 'Amusement & Water Park',
        desc: 'Thrilling roller coasters, wave pools and water slides for family fun days.',
        image: '/assets/images/tour-wonderla.webp',
        alt: 'Roller coaster loops and colorful water slides at Wonderla Hyderabad',
        note: 'Tolls, parking & driver allowance are additional.',
        footerHint: 'Tempo, Urbania or Bus? Ask for rates',
        trips: [
          {
            id: 'day-trip',
            label: 'Return Trip Package',
            days: 1,
            rates: [
              { vehicleId: 'sedan', vehicle: 'Sedan', seats: '5 Seater', price: 3000 },
              { vehicleId: 'ertiga', vehicle: 'Ertiga', seats: '7 Seater', price: 4000 },
              { vehicleId: 'crysta', vehicle: 'Innova Crysta', seats: '8 Seater', price: 6000 }
            ]
          }
        ]
      }
    ];

    const OUTSTATION_TOURS_DATA = [
      { id: 'tirupati', cat: 'pilgrimage', name: 'Tirumala (Tirupati)', state: 'Andhra Pradesh', image: '/assets/images/tour-tirupati.webp', alt: 'Tirumala Tirupati hills and temple gopuram at dawn', days: '3' },
      { id: 'hampi', cat: 'pilgrimage', name: 'Hampi', state: 'Karnataka', image: '/assets/images/tour-hampi.webp', alt: 'Hampi Vijayanagara stone chariot and heritage temple ruins', days: '3' },
      { id: 'arunachalam', cat: 'pilgrimage', name: 'Arunachalam', state: 'Tamil Nadu', image: '/assets/images/tour-arunachalam.webp', alt: 'Arunachalam Annamalaiyar temple towers against sacred mountain', days: '3' },
      { id: 'kerala-munnar', cat: 'getaways', name: 'Kerala (Munnar)', state: 'Kerala', image: '/assets/images/tour-kerala-munnar.webp', alt: 'Misty emerald green tea plantations and hills in Munnar, Kerala', days: '5' },
      { id: 'maredumilly', cat: 'getaways', name: 'Maredumilly', state: 'Andhra Pradesh', image: '/assets/images/tour-maredumilly.webp', alt: 'Maredumilly rainforest waterfall and lush green Eastern Ghats', days: '3' },
      { id: 'visakhapatnam', cat: 'getaways', name: 'Visakhapatnam', state: 'Andhra Pradesh', image: '/assets/images/tour-visakhapatnam.webp', alt: 'Visakhapatnam RK Beach coastline and green hills overview', days: '4' },
      { id: 'chirala', cat: 'getaways', name: 'Chirala', state: 'Andhra Pradesh', image: '/assets/images/tour-chirala.webp', alt: 'Chirala tranquil sandy shoreline and coastal sunrise palms', days: '2' },
      { id: 'vijayawada-durga', cat: 'pilgrimage', name: 'Vijayawada Durga Temple', state: 'Andhra Pradesh', image: '/assets/images/tour-vijayawada-durga.webp', alt: 'Kanaka Durga Temple on Indrakeeladri hill above Krishna River in Vijayawada', days: '2' },
      { id: 'rameshwaram', cat: 'pilgrimage', name: 'Rameshwaram', state: 'Tamil Nadu', image: '/assets/images/tour-rameshwaram.webp', alt: 'Ramanathaswamy Temple corridor and ocean shore at Rameshwaram', days: '5' },
      { id: 'triyambakeshwar', cat: 'pilgrimage', name: 'Triyambakeshwar', state: 'Maharashtra', image: '/assets/images/tour-triyambakeshwar.webp', alt: 'Triyambakeshwar Jyotirlinga carved stone shikhara and Brahmagiri hills', days: '4' },
      { id: 'chikballapur', cat: 'getaways', name: 'Chikballapur', state: 'Karnataka', image: '/assets/images/tour-chikballapur.webp', alt: 'Nandi Hills sea of clouds and scenic ridge in Chikballapur', days: '2' },
      { id: 'goa', cat: 'getaways', name: 'Goa', state: 'Goa', image: '/assets/images/tour-goa.webp', alt: 'Golden palm-lined shoreline and calm sea in Goa', days: '4' },
      { id: 'gokarna', cat: 'getaways', name: 'Gokarna', state: 'Karnataka', image: '/assets/images/tour-gokarna.webp', alt: 'Om Beach coastal cliffs and Arabian Sea cove in Gokarna', days: '4' },
      { id: 'maharashtra', cat: 'pilgrimage', name: 'Maharashtra', state: 'Maharashtra', image: '/assets/images/tour-maharashtra.webp', alt: 'Scenic carved stone caves and temple circuit in Maharashtra', days: '5' }
    ];

    /* Exactly 5 Essential FAQ Questions */
    const FAQ_DATA = [
      {
        q: 'How do I book a vehicle?',
        a: 'Select your vehicle and enter your trip details in the Plan Your Journey section, review your estimated fare, and tap Send Booking Request via WhatsApp. You can also call +91 88974 75573 or +91 85550 55322.'
      },
      {
        q: 'What is included in local rental packages?',
        a: 'Car and SUV local rentals include your chosen package hours and kilometres (4 Hrs / 40 Km up to 12 Hrs / 120 Km), while Tempo Travellers, Urbania and Buses start at 8 Hrs / 80 Km. Additional usage is billed per the selected vehicle tariff.'
      },
      {
        q: 'How is outstation rental pricing calculated?',
        a: 'Outstation trips are billed per kilometre according to the selected vehicle rate (and AC or Non-AC preference where offered), subject to a minimum billing of 300 kilometres per travel day.'
      },
      {
        q: 'Are tolls, parking and driver allowances included?',
        a: 'No. For outstation trips, tolls, border tax, parking charges and driver allowance (batta) are additional. For local tempo, Urbania and bus rentals, tolls, parking and driver food allowance are additional.'
      },
      {
        q: 'How is my booking confirmed?',
        a: 'After you send your pre-filled booking request in WhatsApp, the Sree Ganesh Travels team checks vehicle availability and confirms your final fare and booking directly with you.'
      }
    ];

    const TRIP_LABELS = {
      local: 'Local Rental',
      outstation: 'Outstation Rental',
      airport: 'Airport Pickup & Drop',
      railway: 'Railway Station Pickup & Drop',
      corporate: 'Group & Corporate Transportation'
    };

    /* Single Authoritative Application & Booking State */
    const state = {
      rentalMode: 'local',
      activeNav: 'home',
      localCat: 'all',
      outCat: 'all',
      fleetCat: 'all',
      pkgRegion: 'all',
      pkgDeckIndex: 0,
      pkgSelectedTripId: null,
      pkgSelectedVehicleId: null,
      outTourCat: 'all',
      openFaqIndex: null,
      localSelectedPkg: { sedan: '4h40k', ertiga: '4h40k', crysta: '4h40k' },
      outSelectedAc: { tempo_12: 'ac', tempo_16: 'ac', bus_22: 'ac', bus_28: 'ac', bus_40: 'ac', bus_50: 'ac' },
      booking: {
        vehicleSelected: false,
        choosingVehicle: true,
        reviewOpen: false,
        advancedOpen: false,
        tourPackage: null
      },
      lastWhatsAppMessage: '',
      lastModalTrigger: null,
      isSyncingDates: false
    };

    const OFFICE_COORDS = [17.456959, 78.3060202];

export { VEHICLES, PACKAGES_DATA, OUTSTATION_TOURS_DATA, FAQ_DATA, TRIP_LABELS, state, OFFICE_COORDS };
