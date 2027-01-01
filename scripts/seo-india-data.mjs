// India-wide SEO data for livecard.in (Dec 22 2026, John: "India me Ranking karwani h", "Popular keywords pe").
// 1) INDIA_CITIES: big Indian cities in the same shape as the cities in seo-local-data.mjs (own local text each,
//    no invented reviews, counts or phone numbers; demo cards are fictional sample businesses).
// 2) HEAD_PAGES: pages for high-volume head terms (visiting card maker, PVC visiting card, QR code visiting card,
//    smart visiting card). Prices: PVC ₹299, NFC ₹499, digital card free right now. Never "lifetime".
import { mkCard } from './seo-local-data.mjs';

const W = ['📞 Call', '💬 WhatsApp', '📍 Map', '💾 Save'];

export const INDIA_CITIES = {
  mumbai: { name: 'Mumbai', hiName: 'मुंबई',
    lead: 'In Mumbai people decide fast, often on a local train or between meetings. A LiveCard digital visiting card lets a shop, wholesaler, consultant or service provider share one link that opens with Call, WhatsApp and Map buttons, so the customer saves your number before the next station.',
    hi: 'मुंबई की दुकान, होलसेलर, ऑफ़िस, कंसल्टेंट और सर्विस वालों के लिए डिजिटल विज़िटिंग कार्ड। एक लिंक और QR से ग्राहक तुरंत कॉल, WhatsApp या रास्ता देखे।',
    sec: `<p>From Crawford Market and Zaveri Bazaar to the electronics shops of Lamington Road, Mumbai traders deal with buyers from across India on WhatsApp. Send your LiveCard link with every rate list: <b>firm name, products, shop number and a map pin</b> in one place. Consultants, CAs and agents in office towers can use it as a clean <a href="/dyname/personal-website/">personal page</a>, and sales teams can get matching <a href="/dyname/corporate-visiting-cards/">corporate cards</a>.</p>`,
    chips: ['Wholesale markets', 'Electronics &amp; mobiles', 'Jewellers', 'CAs &amp; consultants', 'Real estate', 'Salons &amp; clinics'],
    faq: [['Can my staff in different branches get their own cards?', 'Yes. Each person can have their own card in the same company design, see Corporate Cards.']],
    demo: ['💻', 'Shah Electronics', 'Laptops &amp; parts · Lamington Road, Mumbai', 'shah-electronics', ['📞 Call', '💬 WhatsApp', '🖼️ Products', '📍 Map']],
    feat: 'Shop number, building and map pin for crowded Mumbai markets',
    local: ['Will buyers outside Mumbai be able to reach my shop?', 'Yes. They can call or WhatsApp you from the card, and the map button opens your exact shop in Google Maps.'],
    rel: ['digital-visiting-card-pune', 'digital-visiting-card-surat', 'corporate-visiting-cards', 'digital-visiting-card-for-shops'] },

  bengaluru: { name: 'Bengaluru', hiName: 'बेंगलुरु',
    lead: 'Bengaluru runs on networking: startups, IT professionals, freelancers and the traders of Chickpet, SP Road and Commercial Street all swap contacts every day. A LiveCard digital business card shares your details with one link, QR code or NFC tap, and stays up to date when your number or role changes.',
    hi: 'बेंगलुरु के स्टार्टअप, IT प्रोफ़ेशनल, फ़्रीलांसर और दुकानदारों के लिए डिजिटल विज़िटिंग कार्ड। लिंक, QR या NFC टैप से कॉन्टैक्ट शेयर करें।',
    sec: `<p>At meetups and client meetings, paper cards end up in a drawer. Share your LiveCard by <b>QR on your phone screen</b> or an <a href="/dyname/nfc-visiting-card/">NFC card tap</a>, and the other person saves your number, email and LinkedIn in one tap. Freelancers can show work samples on a <a href="/dyname/portfolio-page/">portfolio page</a>; silk saree and electronics shops in Chickpet and SP Road can add products and a WhatsApp order button.</p>`,
    chips: ['Startups', 'IT professionals', 'Freelancers', 'Silk &amp; saree shops', 'Electronics', 'Cafés &amp; restaurants'],
    faq: [['Can I add my LinkedIn and portfolio?', 'Yes. Add LinkedIn, website and work samples; they open from buttons on your card.']],
    demo: ['🚀', 'Ananya Rao', 'Product Designer · Indiranagar, Bengaluru', 'ananya-rao', ['📞 Call', '📧 Email', '🔗 LinkedIn', '💾 Save']],
    feat: 'LinkedIn, email and portfolio buttons for networking events',
    local: ['Is a digital card good for meetups and events in Bengaluru?', 'Yes. Show your QR on the phone or tap an NFC card; people save your contact without typing anything.'],
    rel: ['digital-visiting-card-hyderabad', 'digital-visiting-card-chennai', 'portfolio-page', 'nfc-visiting-card'] },

  hyderabad: { name: 'Hyderabad', hiName: 'हैदराबाद',
    lead: 'Hyderabad mixes old trading markets like Laad Bazaar, Begum Bazaar and Koti with the offices of HITEC City and a large pharma industry. A LiveCard digital visiting card gives every trader, clinic, restaurant and professional one link with Call, WhatsApp and Map buttons.',
    hi: 'हैदराबाद के होलसेल बाज़ार, चूड़ी-मोती की दुकानें, फ़ार्मा सप्लायर, रेस्टोरेंट और IT प्रोफ़ेशनल के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Bangle and pearl shops near Charminar get visitors from every state; a card with <b>photos, a map pin and WhatsApp</b> brings them back for the next order. Wholesalers in Begum Bazaar can send the link with rate lists, pharma distributors can share a neat company profile, and biryani and tiffin centres can share a menu on a <a href="/dyname/mini-store/">mini store</a> for WhatsApp orders.</p>`,
    chips: ['Bangles &amp; pearls', 'Wholesalers', 'Pharma distributors', 'Restaurants', 'IT professionals', 'Clinics'],
    faq: [['Can I take food orders on WhatsApp from the card?', 'Yes. Add a free mini store with your menu, and customers send the order to your WhatsApp.']],
    demo: ['💍', 'Noor Pearls &amp; Bangles', 'Pearls · Bangles · Near Charminar, Hyderabad', 'noor-pearls', ['📞 Call', '💬 WhatsApp', '🖼️ Designs', '📍 Map']],
    feat: 'Product photos and a map pin for market shops near Charminar',
    local: ['Can tourists who bought from my shop reorder later?', 'Yes. Once they save your card, they can WhatsApp you from any city and see your latest designs.'],
    rel: ['digital-visiting-card-bengaluru', 'digital-visiting-card-chennai', 'mini-store', 'digital-visiting-card-for-restaurants'] },

  chennai: { name: 'Chennai', hiName: 'चेन्नई',
    lead: 'Chennai’s T. Nagar, Parrys Corner and Ritchie Street are some of the busiest trading areas in South India, and the city is also a base for auto parts makers and service firms. A LiveCard digital visiting card helps every shop and firm share contact, products and location on one link.',
    hi: 'चेन्नई की साड़ी, ज्वेलरी, इलेक्ट्रॉनिक्स और होलसेल दुकानों, ऑटो पार्ट्स सप्लायर और सर्विस वालों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Saree and jewellery shoppers in T. Nagar compare many shops in one trip. A card with <b>photos, shop timings and a WhatsApp button</b> keeps your shop in their phone after they leave. Wholesalers in George Town and parts suppliers can send the link with quotations, and repair services can share it after every job so the next call comes to them.</p>`,
    chips: ['Saree &amp; silk', 'Jewellers', 'Electronics', 'Wholesalers', 'Auto parts', 'Service providers'],
    faq: [['Can I show my products with photos?', 'Yes. Add a gallery, or start a free mini store and share the link.']],
    demo: ['🥻', 'Lakshmi Silks', 'Silk sarees · T. Nagar, Chennai', 'lakshmi-silks', ['📞 Call', '💬 WhatsApp', '🖼️ Sarees', '📍 Map']],
    feat: 'Saree and jewellery photos so shoppers remember your shop',
    local: ['Can a T. Nagar shop show new arrivals on the card?', 'Yes. Update the gallery any time; the same link and QR show the new photos.'],
    rel: ['digital-visiting-card-bengaluru', 'digital-visiting-card-hyderabad', 'digital-visiting-card-for-shops', 'mini-store'] },

  kolkata: { name: 'Kolkata', hiName: 'कोलकाता',
    lead: 'Kolkata’s Burrabazar is one of India’s biggest wholesale markets, and New Market, College Street and the city’s sweet shops draw buyers every day. A LiveCard digital visiting card gives traders, shops and professionals one link to send with every order and enquiry.',
    hi: 'कोलकाता के बड़ाबाज़ार के होलसेलर, न्यू मार्केट की दुकानें, किताबों की दुकानें और मिठाई वालों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Burrabazar wholesalers sell to retailers across East and North-East India over the phone. Your LiveCard link shows <b>firm name, product range, gaddi address and WhatsApp</b>, so a new buyer can trust and save you. Book sellers on College Street can list titles, and sweet shops can share festival box offers with <a href="/dyname/greeting-cards/">offer cards</a>.</p>`,
    chips: ['Burrabazar wholesalers', 'Textiles', 'Book sellers', 'Sweet shops', 'Electronics', 'Transport'],
    faq: [['Can retailers in other states order from me?', 'Yes. They can WhatsApp you from the card, and a free mini store lets them pick products first.']],
    demo: ['🧵', 'Agarwal Textiles', 'Wholesale cloth · Burrabazar, Kolkata', 'agarwal-textiles', ['📞 Call', '💬 WhatsApp', '📦 Range', '📍 Gaddi']],
    feat: 'Firm name, product range and gaddi location for wholesale buyers',
    local: ['Is it useful for wholesale trade in Burrabazar?', 'Yes. Send the link with each rate list; buyers see who you are, save your number and reach you on WhatsApp.'],
    rel: ['digital-visiting-card-patna', 'digital-visiting-card-varanasi', 'digital-visiting-card-for-shops', 'mini-store'] },

  pune: { name: 'Pune', hiName: 'पुणे',
    lead: 'Pune has a huge student population, IT parks in Hinjewadi and Kharadi, and auto and engineering units around Pimpri-Chinchwad and Chakan. A LiveCard digital visiting card works for all of them: tutors, PGs, cafés, suppliers and professionals share one link with Call, WhatsApp and Map buttons.',
    hi: 'पुणे के कोचिंग, PG, कैफ़े, ऑटो पार्ट्स सप्लायर, IT प्रोफ़ेशनल और लक्ष्मी रोड की दुकानों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Students and new residents look for PGs, tiffin services and coaching on their phones. A card with <b>photos, facilities and a map pin</b> answers their questions at once. Engineering suppliers in Pimpri-Chinchwad and Chakan can share a product list with purchase teams, and shops on Laxmi Road can print the QR on bills for repeat orders.</p>`,
    chips: ['Coaching &amp; tutors', 'PG &amp; tiffin', 'Auto &amp; engineering', 'IT professionals', 'Laxmi Road shops', 'Cafés'],
    faq: [['Can a PG or tiffin service share prices and photos?', 'Yes. Add photos and a short price note; you can change them any time.']],
    demo: ['🍱', 'Ghar Ka Tiffin', 'Veg tiffin · Kothrud, Pune', 'ghar-ka-tiffin', ['📞 Call', '💬 WhatsApp', '🍽️ Menu', '📍 Area']],
    feat: 'Photos, timings and a map pin for students and new residents',
    local: ['Can an engineering supplier in Pimpri-Chinchwad use it?', 'Yes. Share your firm profile and product list with purchase managers on one link.'],
    rel: ['digital-visiting-card-mumbai', 'digital-visiting-card-nagpur', 'digital-visiting-card-for-coaching-institutes', 'corporate-visiting-cards'] },

  ahmedabad: { name: 'Ahmedabad', hiName: 'अहमदाबाद',
    lead: 'Ahmedabad is a city of traders: textile markets, Relief Road electronics, Manek Chowk and many GIDC industrial units. A LiveCard digital visiting card gives every firm and shop a professional link to send with quotations, catalogues and festival offers.',
    hi: 'अहमदाबाद के कपड़ा व्यापारी, इलेक्ट्रॉनिक्स की दुकानें, GIDC की फ़ैक्ट्रियाँ और हर कारोबार के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Most Ahmedabad trade starts with a phone call and a WhatsApp catalogue. Send your LiveCard link with it: <b>firm name, products, factory or shop location and WhatsApp</b>. GIDC units can give each salesperson a <a href="/dyname/corporate-visiting-cards/">company card</a>, and shops can send Diwali and Uttarayan offers with <a href="/dyname/greeting-cards/">offer cards</a> carrying their name.</p>`,
    chips: ['Textile traders', 'GIDC units', 'Electronics', 'Jewellers', 'Food &amp; farsan', 'Real estate'],
    faq: [['Can I send festival offers to my customers?', 'Yes. Make an offer card with your shop name and send it on WhatsApp.']],
    demo: ['🏭', 'Patel Pumps', 'Pumps &amp; motors · Naroda GIDC, Ahmedabad', 'patel-pumps', ['📞 Call', '💬 WhatsApp', '📦 Products', '📍 Factory']],
    feat: 'Factory or shop location with products for outstation buyers',
    local: ['Can a GIDC factory share its location with transporters?', 'Yes. Add the factory address and map pin; drivers and buyers open directions in one tap.'],
    rel: ['digital-visiting-card-surat', 'digital-visiting-card-vadodara', 'corporate-visiting-cards', 'greeting-cards'] },

  surat: { name: 'Surat', hiName: 'सूरत',
    lead: 'Surat is India’s diamond and synthetic textile hub. Diamond offices in Varachha and Mahidharpura and the textile markets on Ring Road deal with buyers across India and abroad. A LiveCard digital visiting card gives every trader a link that shows products, contact buttons and location.',
    hi: 'सूरत के डायमंड ऑफ़िस, साड़ी और कपड़ा होलसेलर, ट्रेडर और एजेंट के लिए डिजिटल विज़िटिंग कार्ड। कैटलॉग के साथ अपना कार्ड लिंक भेजिए।',
    sec: `<p>Saree and dress material wholesalers send catalogues to retailers in every state. Put your LiveCard link under each catalogue: <b>firm name, market and shop number, product photos and WhatsApp</b>. Buyers save you correctly, so the next order comes to your number. Agents and brokers can share a simple card with the firms they represent.</p>`,
    chips: ['Saree wholesalers', 'Dress material', 'Diamond offices', 'Agents &amp; brokers', 'Embroidery units', 'Transport'],
    faq: [['Can I show my catalogue on the card?', 'Yes. Add product photos, or use the free mini store so buyers pick designs before messaging.']],
    demo: ['🥻', 'Shree Krishna Sarees', 'Wholesale sarees · Ring Road, Surat', 'shree-krishna-sarees', ['📞 Call', '💬 WhatsApp', '🖼️ Catalogue', '📍 Shop']],
    feat: 'Catalogue photos and shop number for saree and textile buyers',
    local: ['Will retailers in other states trust a digital card?', 'Your card shows your firm name, market, photos and contact clearly, and a ✔ Verified tag comes with the LiveCard PVC and NFC cards.'],
    rel: ['digital-visiting-card-ahmedabad', 'digital-visiting-card-mumbai', 'mini-store', 'digital-visiting-card-for-shops'] },

  indore: { name: 'Indore', hiName: 'इंदौर',
    lead: 'Indore is Madhya Pradesh’s business capital, from the Rajwada and Sarafa markets to the cloth market and the factories of Pithampur. A LiveCard digital visiting card gives shops, food joints, coaching centres and suppliers one link to share with customers.',
    hi: 'इंदौर के राजवाड़ा-सराफ़ा की दुकानें, कपड़ा बाज़ार, खाने की दुकानें, कोचिंग और पीथमपुर की फ़ैक्ट्रियों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Indore loves its food, and customers share good places with friends on WhatsApp. A card with <b>menu, timings and a map pin</b> travels with that message. Coaching centres in Bhawarkua can share batches, cloth traders can send their range to retailers across MP, and Pithampur suppliers can give purchase teams a neat profile.</p>`,
    chips: ['Food &amp; namkeen', 'Cloth market', 'Jewellers', 'Coaching', 'Pithampur suppliers', 'Clinics'],
    faq: [['Can a food shop share its menu?', 'Yes. Add the menu to your card or a free mini store, with a WhatsApp order button.']],
    demo: ['🥘', 'Rajwada Namkeen', 'Namkeen &amp; sweets · Rajwada, Indore', 'rajwada-namkeen', ['📞 Call', '💬 Order', '🍽️ Menu', '📍 Map']],
    feat: 'Menu, timings and map pin that customers forward to friends',
    local: ['Can a coaching centre in Indore share batch details?', 'Yes. Add classes, batches and timings; students and parents message you from the card.'],
    rel: ['digital-visiting-card-bhopal', 'digital-visiting-card-for-restaurants', 'digital-visiting-card-for-coaching-institutes', 'mini-store'] },

  bhopal: { name: 'Bhopal', hiName: 'भोपाल',
    lead: 'Bhopal has busy markets like New Market and Chowk Bazaar, many government offices, hospitals and coaching institutes. A LiveCard digital visiting card helps shops, doctors, tutors and service providers share their details on one link with Call and WhatsApp buttons.',
    hi: 'भोपाल के न्यू मार्केट और चौक बाज़ार की दुकानें, डॉक्टर, कोचिंग, वकील और सर्विस वालों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Patients and students coming from nearby districts often do not know the city well. A card with a <b>map pin, timings and a WhatsApp button</b> helps them reach you. Advocates and consultants near government offices can share a professional <a href="/dyname/personal-website/">personal page</a>, and Chowk Bazaar shops selling zari and batua work can show product photos.</p>`,
    chips: ['Market shops', 'Doctors &amp; clinics', 'Coaching', 'Advocates', 'Zari &amp; handicraft', 'Service providers'],
    faq: [['Can a doctor show OPD timings?', 'Yes. Add timings for each day; change them any time on the same link.']],
    demo: ['⚖️', 'Adv. Rakesh Tiwari', 'Advocate · Civil &amp; Property · Bhopal', 'adv-rakesh-tiwari', ['📞 Call', '💬 WhatsApp', '📍 Chamber', '💾 Save']],
    feat: 'Map pin and timings for visitors from nearby districts',
    local: ['Can an advocate or consultant in Bhopal use it?', 'Yes. Share your practice areas, chamber address and contact buttons on one professional link.'],
    rel: ['digital-visiting-card-indore', 'digital-visiting-card-for-doctors', 'personal-website', 'digital-visiting-card-lucknow'] },

  patna: { name: 'Patna', hiName: 'पटना',
    lead: 'Patna is one of India’s biggest coaching hubs and the main market for Bihar, with Hathwa Market, Patna Market and the shops of Boring Road. A LiveCard digital visiting card gives coaching centres, shops, doctors and service providers one link to share in WhatsApp groups.',
    hi: 'पटना की कोचिंग, बोरिंग रोड और पटना मार्केट की दुकानें, डॉक्टर, लॉज और सर्विस वालों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Students from all over Bihar come to Patna for coaching and look for a <b>lodge, mess or library</b> near their institute. A card with photos, facilities and a map pin gets their call. Coaching centres can share batches and results, and doctors can share OPD timings with patients who travel from other districts.</p>`,
    chips: ['Coaching', 'Lodges &amp; mess', 'Libraries', 'Doctors', 'Market shops', 'Service providers'],
    faq: [['Can a library or lodge show seats and facilities?', 'Yes. Add photos and a list of facilities; students enquire on WhatsApp.']],
    demo: ['📖', 'Vidya Self Study Library', 'AC library · Musallahpur, Patna', 'vidya-library', ['📞 Call', '💬 WhatsApp', '🖼️ Photos', '📍 Map']],
    feat: 'Batches, facilities and a map pin for students coming to Patna',
    local: ['Can a coaching centre in Patna share its card in student groups?', 'Yes. The link shows a preview with your name and opens your batches, timings and contact buttons.'],
    rel: ['digital-visiting-card-varanasi', 'digital-visiting-card-kolkata', 'digital-visiting-card-for-coaching-institutes', 'digital-visiting-card-for-doctors'] },

  kanpur: { name: 'Kanpur', hiName: 'कानपुर',
    lead: 'Kanpur is known for leather goods, textiles and its industrial areas like Panki and Dada Nagar, along with big markets such as Naveen Market and Phool Bagh. A LiveCard digital visiting card helps manufacturers, traders and shops share a professional link with buyers.',
    hi: 'कानपुर के लेदर, कपड़ा, इंडस्ट्रियल यूनिट, होलसेल और रिटेल कारोबार के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Leather and textile units deal with buyers and exporters who want to see the product range before a visit. Your LiveCard link shows <b>products, unit photos, location and WhatsApp</b>. Shops in Naveen Market can print the QR on bills and send festival offers, and transporters can share their routes and contact.</p>`,
    chips: ['Leather goods', 'Textiles', 'Industrial units', 'Wholesalers', 'Shops', 'Transport'],
    faq: [['Can my sales staff get cards with the company name?', 'Yes. Corporate cards give each person a card in the same design.']],
    demo: ['👞', 'Kanpur Leather Works', 'Footwear &amp; belts · Jajmau, Kanpur', 'kanpur-leather', ['📞 Call', '💬 WhatsApp', '🖼️ Range', '📍 Unit']],
    feat: 'Product range and unit photos for leather and textile buyers',
    local: ['Can exporters and buyers find my unit?', 'Yes. Add the unit address with a map pin; buyers open directions in one tap.'],
    rel: ['digital-visiting-card-lucknow', 'digital-visiting-card-agra', 'corporate-visiting-cards', 'digital-visiting-card-for-shops'] },

  nagpur: { name: 'Nagpur', hiName: 'नागपुर',
    lead: 'Nagpur sits at the centre of India, with wholesale trade in Itwari, the Sitabuldi market, orange traders and the MIHAN business area. A LiveCard digital visiting card gives traders, transporters, shops and professionals one link with Call, WhatsApp and Map buttons.',
    hi: 'नागपुर के इतवारी के होलसेलर, सीताबर्डी की दुकानें, संतरा व्यापारी, ट्रांसपोर्ट और प्रोफ़ेशनल के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Being in the middle of the country, Nagpur trade reaches buyers in many states. Send your card link with each rate: <b>firm name, products, godown location and WhatsApp</b>. Transporters can list their routes, and Sitabuldi shops can put the QR on bags and bills so customers reorder.</p>`,
    chips: ['Itwari wholesalers', 'Orange traders', 'Transport &amp; logistics', 'Sitabuldi shops', 'Coaching', 'Clinics'],
    faq: [['Can a transporter show routes and vehicles?', 'Yes. Add routes, vehicle types and photos; customers call or WhatsApp you from the card.']],
    demo: ['🚚', 'Central India Roadlines', 'Transport · Itwari, Nagpur', 'central-india-roadlines', ['📞 Call', '💬 WhatsApp', '🛣️ Routes', '📍 Office']],
    feat: 'Godown or office location for buyers and transporters',
    local: ['Can orange traders share their card with buyers?', 'Yes. Send the link with your rates; buyers anywhere can save your number and WhatsApp you.'],
    rel: ['digital-visiting-card-pune', 'digital-visiting-card-indore', 'digital-visiting-card-for-shops', 'mini-store'] },

  noida: { name: 'Noida', hiName: 'नोएडा',
    lead: 'Noida brings together IT offices, factories in its industrial sectors, the Sector 18 market and fast-growing housing societies. A LiveCard digital visiting card works for professionals, suppliers, shops and home services that need to share contact details many times a day.',
    hi: 'नोएडा के ऑफ़िस प्रोफ़ेशनल, फ़ैक्ट्री, सेक्टर 18 की दुकानें और सोसाइटी में सर्विस देने वालों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>In Noida and Greater Noida, home services such as electricians, AC repair, tutors and maids get work through <b>society WhatsApp groups</b>. A card link with your services, area and Call button gets saved and forwarded. Factory owners can share a company profile with buyers, and office teams can use matching <a href="/dyname/corporate-visiting-cards/">corporate cards</a>.</p>`,
    chips: ['Office professionals', 'Factories', 'Society services', 'Sector 18 shops', 'Real estate', 'Tutors'],
    faq: [['Can I share my card in society WhatsApp groups?', 'Yes. The link shows a preview with your name and photo, and opens your services and Call button.']],
    demo: ['❄️', 'CoolCare AC Service', 'AC repair · Sector 62, Noida', 'coolcare-ac', W],
    feat: 'Services and areas covered for society WhatsApp groups',
    local: ['Can a home service provider in Noida use it without a shop?', 'Yes. Leave the address out and show the sectors you cover instead.'],
    rel: ['digital-visiting-card-delhi', 'digital-visiting-card-ghaziabad', 'digital-visiting-card-gurugram', 'digital-visiting-card-for-electricians-plumbers'] },

  gurugram: { name: 'Gurugram', hiName: 'गुरुग्राम',
    lead: 'Gurugram is full of corporate offices, from Cyber City to Golf Course Road, with export units in Udyog Vihar and a large market in Sadar Bazaar. A LiveCard digital business card lets professionals, teams and businesses share contact details with a link, QR or NFC tap.',
    hi: 'गुरुग्राम के कॉर्पोरेट प्रोफ़ेशनल, कंपनी टीम, एक्सपोर्ट यूनिट और सदर बाज़ार की दुकानों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Corporate teams change roles and numbers often, and printed cards go out of date. With LiveCard, each employee gets a <b>card in the company design</b> that you can update without reprinting, see <a href="/dyname/corporate-visiting-cards/">corporate cards</a>. Professionals can tap a <a href="/dyname/nfc-visiting-card/">LiveCard NFC card</a> at meetings, and export units can share a clean company profile with buyers.</p>`,
    chips: ['Corporate teams', 'Consultants', 'Export units', 'Real estate', 'Sadar Bazaar shops', 'Clinics'],
    faq: [['Can our company update cards for all employees?', 'Yes. Corporate cards use one company design, and each card can be updated without reprinting.']],
    demo: ['💼', 'Rohit Malhotra', 'Sales Head · Cyber City, Gurugram', 'rohit-malhotra', ['📞 Call', '📧 Email', '🔗 LinkedIn', '💾 Save']],
    feat: 'Company design for every employee, updated without reprinting',
    local: ['Is an NFC card useful for client meetings in Gurugram?', 'Yes. Tap the LiveCard NFC card on the client’s phone and your card opens; the QR on the card works on phones without NFC.'],
    rel: ['digital-visiting-card-delhi', 'digital-visiting-card-noida', 'corporate-visiting-cards', 'nfc-visiting-card'] },

  ghaziabad: { name: 'Ghaziabad', hiName: 'गाज़ियाबाद',
    lead: 'Ghaziabad has large industrial areas such as Sahibabad and Loni, busy markets like Turab Nagar, and many housing societies along the NH-24 and Raj Nagar Extension. A LiveCard digital visiting card helps units, shops and home service providers share contact in one tap.',
    hi: 'गाज़ियाबाद की फ़ैक्ट्रियों, तुराब नगर की दुकानों, सोसाइटी सर्विस और प्रॉपर्टी डीलर के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Industrial units in Sahibabad and Loni deal with buyers who want a quick profile before a visit. Send your LiveCard link: <b>products, unit address with map pin and WhatsApp</b>. Property dealers in Raj Nagar Extension can share listings, and shops in Turab Nagar can print the QR on bills.</p>`,
    chips: ['Industrial units', 'Property dealers', 'Market shops', 'Society services', 'Coaching', 'Clinics'],
    faq: [['Can a property dealer share new listings?', 'Yes. Update the gallery as deals change; the link stays the same.']],
    demo: ['🏠', 'Tyagi Properties', 'Flats · Plots · Raj Nagar Extension', 'tyagi-properties', ['📞 Call', '💬 WhatsApp', '🖼️ Listings', '📍 Office']],
    feat: 'Unit or office address with a map pin for buyers and visitors',
    local: ['Can a factory in Sahibabad use it as a company profile?', 'Yes. Add products, photos and the unit location, and share one link with buyers.'],
    rel: ['digital-visiting-card-noida', 'digital-visiting-card-delhi', 'digital-visiting-card-meerut', 'digital-visiting-card-for-property-dealers'] },

  ludhiana: { name: 'Ludhiana', hiName: 'लुधियाना',
    lead: 'Ludhiana is India’s hosiery and knitwear capital and a big centre for bicycle and auto parts. Manufacturers and wholesalers in markets like Ghumar Mandi and Chaura Bazaar can share a LiveCard link that shows products, contact buttons and location.',
    hi: 'लुधियाना के होज़री, ऊनी कपड़े, साइकिल और ऑटो पार्ट्स बनाने वालों और होलसेलर के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Winter season orders come from retailers all over North India. Your LiveCard link with <b>product photos, firm name and WhatsApp</b> lets them reorder without searching for your number. Cycle and auto parts makers can share a product list with dealers, and each salesperson can carry a <a href="/dyname/corporate-visiting-cards/">company card</a>.</p>`,
    chips: ['Hosiery &amp; knitwear', 'Woollens', 'Cycle parts', 'Auto parts', 'Wholesalers', 'Shops'],
    faq: [['Can dealers see my latest designs?', 'Yes. Update photos for each season; dealers open the same link and see the new range.']],
    demo: ['🧶', 'Punjab Knit Fab', 'Hosiery &amp; woollens · Ludhiana', 'punjab-knit-fab', ['📞 Call', '💬 WhatsApp', '🖼️ Range', '📍 Unit']],
    feat: 'Season-wise product photos for hosiery and woollen buyers',
    local: ['Can a Ludhiana manufacturer share the card with dealers in other states?', 'Yes. Send the link on WhatsApp; dealers save your number and see your products.'],
    rel: ['digital-visiting-card-chandigarh', 'digital-visiting-card-yamunanagar', 'corporate-visiting-cards', 'mini-store'] },

  agra: { name: 'Agra', hiName: 'आगरा',
    lead: 'Agra welcomes tourists from around the world to the Taj Mahal and is also known for leather footwear, petha and marble inlay work. A LiveCard digital visiting card helps hotels, guides, handicraft shops and footwear makers share contact and photos on one link.',
    hi: 'आगरा के होटल, गाइड, टैक्सी, पेठा और मार्बल की दुकानें और जूते बनाने वालों के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>A tourist who liked your service may want to book again or recommend you to friends. A card with <b>photos, WhatsApp and a map pin</b> stays in their phone. Guides and taxi operators can share the link after each trip, marble inlay and petha shops can show products, and footwear units can send their range to dealers.</p>`,
    chips: ['Hotels &amp; guest houses', 'Guides &amp; taxi', 'Marble inlay', 'Petha &amp; sweets', 'Footwear units', 'Restaurants'],
    faq: [['Can foreign tourists read my card?', 'Yes. Show your details in English, with Hindi as well if you wish.']],
    demo: ['🕌', 'Taj View Guest House', 'Rooms · Near Taj East Gate, Agra', 'taj-view-guest-house', ['📞 Call', '💬 WhatsApp', '🖼️ Rooms', '📍 Map']],
    feat: 'Photos and WhatsApp for tourists who want to book again',
    local: ['Can a guide or taxi driver in Agra use it?', 'Yes. Share the link with every guest so they save your number and recommend you to friends.'],
    rel: ['digital-visiting-card-kanpur', 'digital-visiting-card-delhi', 'digital-visiting-card-jaipur', 'digital-visiting-card-haridwar'] },

  varanasi: { name: 'Varanasi', hiName: 'वाराणसी',
    lead: 'Varanasi draws pilgrims and tourists all year to its ghats and temples, and its Banarasi silk sarees are sold across India. A LiveCard digital visiting card helps saree weavers and shops, guest houses, boat operators and pandits share contact and photos on one link.',
    hi: 'बनारस के बनारसी साड़ी बुनकर और दुकानें, गेस्ट हाउस, नाव वाले, पंडित जी और गाइड के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Banarasi saree buyers often order again from home after their first visit. A card with <b>saree photos, WhatsApp and the shop location</b> makes that easy. Guest houses near the ghats can show rooms, boat operators and guides can share the link after each trip, and pandits can share their puja services with families who live in other cities.</p>`,
    chips: ['Banarasi sarees', 'Weavers', 'Guest houses', 'Boats &amp; guides', 'Puja services', 'Restaurants'],
    faq: [['Can I take saree orders from other cities?', 'Yes. Buyers see your photos and send the order on WhatsApp; a free mini store lets them pick designs.']],
    demo: ['🥻', 'Kashi Banarasi Sarees', 'Pure silk · Near Godowlia, Varanasi', 'kashi-banarasi', ['📞 Call', '💬 WhatsApp', '🖼️ Sarees', '📍 Shop']],
    feat: 'Saree photos and WhatsApp for buyers who reorder from home',
    local: ['Can a pandit or puja service in Varanasi use it?', 'Yes. List your puja services and timings; families in other cities can call or WhatsApp you.'],
    rel: ['digital-visiting-card-patna', 'digital-visiting-card-lucknow', 'digital-visiting-card-haridwar', 'mini-store'] },

  vadodara: { name: 'Vadodara', hiName: 'वडोदरा',
    lead: 'Vadodara has old markets like Mandvi and Raopura, the Alkapuri business area, and many chemical and engineering units in its industrial estates. A LiveCard digital visiting card gives shops, suppliers and professionals one link with Call, WhatsApp and Map buttons.',
    hi: 'वडोदरा के मांडवी-रावपुरा की दुकानें, अलकापुरी के ऑफ़िस, केमिकल और इंजीनियरिंग यूनिट के लिए डिजिटल विज़िटिंग कार्ड।',
    sec: `<p>Engineering and chemical suppliers send quotations to purchase teams in many companies. A LiveCard link with your <b>firm profile, products and contact</b> makes your quote easy to remember. Shops in Mandvi can print the QR on bills, and during Navratri, event organisers and garba classes can share details with a <a href="/dyname/digital-invitation/">digital invitation</a>.</p>`,
    chips: ['Engineering units', 'Chemical suppliers', 'Mandvi shops', 'Garba classes', 'Clinics', 'Consultants'],
    faq: [['Can I share a company profile with purchase managers?', 'Yes. Add your products, certifications you choose to show and contact details on one link.']],
    demo: ['⚙️', 'Baroda Valves', 'Industrial valves · Makarpura, Vadodara', 'baroda-valves', ['📞 Call', '💬 WhatsApp', '📦 Products', '📍 Unit']],
    feat: 'Firm profile and products to send with every quotation',
    local: ['Can a garba class share batch timings?', 'Yes. Add batches, fees enquiry and location; students message you on WhatsApp.'],
    rel: ['digital-visiting-card-ahmedabad', 'digital-visiting-card-surat', 'corporate-visiting-cards', 'digital-invitation'] }
};

const STEPS = ['Tap “Create Free Card” and sign in with your mobile number', 'Pick a design and add your details', 'Publish, then share the link or QR, or order a printed PVC or NFC card'];
const ORDER = `<p><b>Want a printed card too?</b> Order the <a href="/dyname/store/pvc-smart-card/">LiveCard PVC card for ₹299</a> or the <a href="/dyname/store/nfc-smart-card/">NFC card for ₹499</a>, plus delivery charges. Both carry your own QR code that opens your live digital card, and come with the ✔ Verified tag. The digital card itself is free right now.</p>`;

export const HEAD_PAGES = [
{slug:'visiting-card-maker', go:'visiting',
 mockHtml: mkCard('🎨', 'Kapoor Interiors', 'Interior design · Modular kitchen', 'kapoor-interiors', ['📞 Call', '💬 WhatsApp', '🖼️ Work', '💾 Save']),
 title:'Visiting Card Maker Online Free – Design Your Card on Mobile | LiveCard.in',
 desc:'Free online visiting card maker: pick a design, add your details and get a digital card with link and QR in 2 minutes. Order PVC (₹299) or NFC (₹499) print. विज़िटिंग कार्ड ऑनलाइन बनाएँ।',
 h1:'Visiting Card Maker: design your card online, free',
 lead:'Make a visiting card on your phone in about two minutes. Choose a ready design, add your name, business, number and logo, and get a live digital card with its own link and QR code. If you want a card for your pocket too, order it printed on PVC or with an NFC chip.',
 hi:'मोबाइल से फ़्री में विज़िटिंग कार्ड बनाइए: डिज़ाइन चुनिए, नाम, नंबर और लोगो डालिए, और लिंक व QR वाला डिजिटल कार्ड तुरंत तैयार। छपा हुआ PVC कार्ड ₹299 या NFC कार्ड ₹499 में मँगाइए।',
 secTitle:'Digital, PVC or NFC: which visiting card do you need?',
 sec:`<table><tr><th>Card</th><th>Price</th><th>Best for</th></tr><tr><td>Digital visiting card (link + QR)</td><td>Free right now</td><td>WhatsApp, Instagram bio, email signature, Google profile</td></tr><tr><td><a href="/dyname/store/pvc-smart-card/">LiveCard PVC card</a></td><td>₹299</td><td>A strong printed card to hand over, with your QR on it</td></tr><tr><td><a href="/dyname/store/nfc-smart-card/">LiveCard NFC card</a></td><td>₹499</td><td>Tap on a phone to open your card, QR for other phones</td></tr></table><p>All three show the same live card. Change your number, address or offer any time and the link, QR and NFC chip keep working with the new details, so you never reprint because of a change.</p>`,
 feats:['Ready designs for shops, professionals, doctors, agents and more','Your logo, photo, colours and business details','Call, WhatsApp, email, map and save-contact buttons','Download the QR to print on boards, bills and packaging','Hindi and English on the same card','Order a printed PVC or NFC card with your QR'],
 steps:STEPS,
 faq:[['Is the visiting card maker free?','Yes. Making and sharing the digital visiting card is free right now. Printed PVC (₹299) and NFC (₹499) cards are paid.'],['Can I make a visiting card on my mobile?','Yes. Everything works in your phone browser or the LiveCard Android app.'],['Can I print my own paper cards with the QR?','Yes. Download your QR code and add it to any card or board you print.'],['How is it different from a design app?','A design app gives you a picture. LiveCard gives you a live card with working buttons, a link and a QR that always shows your latest details.'],['Can I make cards in Hindi?','Yes. You can show Hindi and English together on your card.']],
 rel:['digital-visiting-card','digital-business-card-maker','pvc-visiting-card','nfc-visiting-card']},

{slug:'pvc-visiting-card', go:'visiting', cta:'/dyname/store/pvc-smart-card/', ctaText:'Order PVC Card ₹299',
 mockHtml: mkCard('💳', 'Sharma Hardware', 'PVC card · QR on the back', 'sharma-hardware', ['📞 Call', '💬 WhatsApp', '🔳 QR', '✔ Verified']),
 title:'PVC Visiting Card ₹299 with QR Code – Smart PVC Business Card | LiveCard.in',
 desc:'Strong PVC visiting card printed with your details and your own QR code that opens your live digital card. ₹299 plus delivery charges across India. PVC विज़िटिंग कार्ड ₹299।',
 h1:'PVC Visiting Card with your own QR code, ₹299',
 lead:'A PVC visiting card is a strong plastic card, like an ATM card, that does not tear or bend in a wallet. The LiveCard PVC card is printed with your details and your own QR code. Anyone who scans it opens your live digital card with Call, WhatsApp and Map buttons.',
 hi:'ATM कार्ड जैसा मज़बूत PVC विज़िटिंग कार्ड, आपकी जानकारी और आपके अपने QR कोड के साथ। QR स्कैन करते ही आपका लाइव डिजिटल कार्ड खुलता है। कीमत ₹299, पूरे भारत में डिलीवरी शुल्क अलग से।',
 secTitle:'PVC card vs paper card',
 sec:`<table><tr><th></th><th>Paper visiting card</th><th>LiveCard PVC card</th></tr><tr><td>Strength</td><td>Tears and bends</td><td>Strong PVC, like an ATM card</td></tr><tr><td>Number or address changes</td><td>Reprint the whole box</td><td>Edit your digital card, the printed QR shows the new details</td></tr><tr><td>Buttons</td><td>None</td><td>Scan opens Call, WhatsApp, Map and save-contact</td></tr><tr><td>Trust</td><td>Plain print</td><td>✔ Verified tag on your card</td></tr></table><p>You also get a QR sticker with the same QR for your counter or office. Pay online with Razorpay (UPI, card or net banking); the card is delivered to your home (delivery charges extra). Want a tap card instead? See the <a href="/dyname/nfc-visiting-card/">NFC visiting card</a> for ₹499.</p>`,
 feats:['Strong PVC card printed with your details','Your own QR code that opens your live digital card','✔ Verified tag','QR sticker for your counter or office','Free digital card and mini website on the same link','Free home delivery across India'],
 steps:['Make your free LiveCard digital card','Open the LiveCard store and choose the PVC card','Pay ₹299 online; the card is printed and delivered to your home (delivery charges extra)'],
 faq:[['What is the price of the LiveCard PVC visiting card?','₹299 for the PVC card with your QR code and the ✔ Verified tag, plus delivery charges.'],['Will the QR stop working if I change my number?','No. The QR opens your live card, so after you edit your details the same printed QR shows the new number.'],['How do I pay?','Online through Razorpay: UPI, debit or credit card, or net banking.'],['Is the digital card included?','Yes. The PVC card opens your LiveCard digital card, which is free right now.']],
 noFree:true,
 rel:['nfc-visiting-card','visiting-card-maker','smart-visiting-card','digital-visiting-card']},

{slug:'qr-code-visiting-card', go:'visiting',
 mockHtml: mkCard('🔳', 'Verma Mobile Repair', 'Scan the QR to save my number', 'verma-mobile', ['📞 Call', '💬 WhatsApp', '📍 Map', '💾 Save']),
 title:'QR Code Visiting Card – Free QR Business Card Maker | LiveCard.in',
 desc:'Make a free QR code visiting card: one scan opens your card with Call, WhatsApp, map and save-contact. Print the QR on boards, bills and cards. QR कोड वाला विज़िटिंग कार्ड।',
 h1:'QR Code Visiting Card: one scan, your contact is saved',
 lead:'A QR code visiting card turns any phone camera into your contact button. When a customer scans your LiveCard QR, your card opens with Call, WhatsApp, Map and Save Contact buttons, so nobody has to type your number again.',
 hi:'QR कोड वाला विज़िटिंग कार्ड: ग्राहक फ़ोन के कैमरे से स्कैन करे और आपका कार्ड खुल जाए, कॉल, WhatsApp, रास्ता और नंबर सेव करने के बटन के साथ।',
 secTitle:'Where to put your QR code',
 sec:`<ul class="f"><li><b>Shop counter and board:</b> walk-in customers save your number before they leave.</li><li><b>Bills, bags and boxes:</b> repeat orders come straight to your WhatsApp.</li><li><b>Vehicle and site boards:</b> people can scan instead of noting the number.</li><li><b>Printed visiting cards:</b> add the QR to your paper card, or order a <a href="/dyname/pvc-visiting-card/">PVC card with your QR</a> for ₹299.</li><li><b>Phone screen:</b> show the QR at meetings and events.</li></ul><p>The QR never changes. Edit your card any time and the same QR shows the latest details. For reviews, use a separate <a href="/dyname/google-review-qr/">Google review QR</a>.</p>`,
 feats:['Your own QR code that never changes','Scan opens Call, WhatsApp, Map and Save Contact','Download in high quality for printing','Works with any phone camera, no app needed','Change details any time, same QR','Printed PVC and NFC cards available'],
 steps:STEPS,
 faq:[['Do customers need a QR scanner app?','No. Most phone cameras and Google Lens open the QR directly.'],['Will my QR change if I edit the card?','No. The QR stays the same and always opens the latest card.'],['Can I print the QR myself?','Yes. Download it and print it on boards, bills, stickers or cards.'],['Is it free?','Yes. The digital card and its QR are free right now. Printed PVC (₹299) and NFC (₹499) cards are paid.']],
 noFree:true,
 rel:['google-review-qr','pvc-visiting-card','digital-visiting-card','online-visiting-card']},

{slug:'smart-visiting-card', go:'visiting', cta:'/dyname/store/', ctaText:'See PVC & NFC Cards',
 mockHtml: mkCard('📶', 'Neha Gupta', 'Tap or scan to save my contact', 'neha-gupta', ['📶 Tap', '🔳 Scan', '💬 WhatsApp', '💾 Save']),
 title:'Smart Visiting Card – NFC & QR Smart Business Card in India | LiveCard.in',
 desc:'Smart visiting card that opens your live digital card with an NFC tap or QR scan. LiveCard PVC smart card ₹299, NFC smart card ₹499, digital card free right now. स्मार्ट विज़िटिंग कार्ड।',
 h1:'Smart Visiting Card: tap or scan to share your contact',
 lead:'A smart visiting card connects a physical card to a live digital card. Tap the LiveCard NFC card on a phone, or scan its QR code, and your card opens with Call, WhatsApp, Map and Save Contact buttons. Update your details any time without reprinting.',
 hi:'स्मार्ट विज़िटिंग कार्ड: फ़ोन से छुआते ही (NFC) या QR स्कैन करते ही आपका लाइव डिजिटल कार्ड खुलता है। जानकारी बदलें तो कार्ड दोबारा छपवाने की ज़रूरत नहीं।',
 secTitle:'Choose your smart card',
 sec:`<table><tr><th>Card</th><th>How it opens</th><th>Price</th></tr><tr><td><a href="/dyname/store/nfc-smart-card/">LiveCard NFC smart card</a></td><td>Tap on an NFC phone, or scan the QR</td><td>₹499</td></tr><tr><td><a href="/dyname/store/pvc-smart-card/">LiveCard PVC smart card</a></td><td>Scan the QR</td><td>₹299</td></tr><tr><td><a href="/dyname/digital-visiting-card/">Digital visiting card</a></td><td>Link, QR on screen</td><td>Free right now</td></tr></table><p>Both printed cards come with the ✔ Verified tag and a QR sticker for your office or counter, are paid online with Razorpay and delivered to your home (delivery charges extra). Most Android phones read NFC; for other phones, the QR on the card does the same job.</p>`,
 feats:['NFC tap and QR scan on the same card','Opens your live digital card and mini website','✔ Verified tag','QR sticker for your office or counter','Update details without reprinting','Free home delivery across India'],
 steps:['Make your free LiveCard digital card','Choose the NFC (₹499) or PVC (₹299) card in the store','Pay online; the card is printed and delivered to your home (delivery charges extra)'],
 faq:[['What is a smart visiting card?','A physical card with an NFC chip and/or QR code that opens your live digital card on the other person’s phone.'],['Does it work on iPhone?','Recent iPhones can read NFC tags, and every phone camera can scan the QR on the card.'],['Do I pay every year?','The printed card is a one-time purchase. The digital card is free right now.'],['Can I change my details later?','Yes. Edit your digital card; the NFC chip and QR open the updated card.']],
 noFree:true,
 rel:['nfc-visiting-card','pvc-visiting-card','visiting-card-maker','corporate-visiting-cards']}
];

export const HEAD_NAMES = {
  'visiting-card-maker': 'Visiting Card Maker',
  'pvc-visiting-card': 'PVC Visiting Card',
  'qr-code-visiting-card': 'QR Code Visiting Card',
  'smart-visiting-card': 'Smart Visiting Card'
};
export { ORDER };

// More trades with high search demand across India (Dec 22 2026, John: "Jo best possible efforts ho vo kar do PROMOTE KARNE Ke").
// Passed through biz() in make-landing-growth.mjs, so each gets the "free right now" line and FAQ.
export const MORE_TRADES = {
  'ca-tax-consultants': {
    mockHtml: mkCard('📊', 'CA Pooja Jain', 'GST · ITR · Audit · Company registration', 'ca-pooja-jain', ['📞 Call', '💬 WhatsApp', '📧 Email', '💾 Save']),
    title: 'Digital Visiting Card for CA & Tax Consultants – Free | LiveCard.in',
    desc: 'Free digital visiting card for chartered accountants, GST and tax consultants: services, office map, WhatsApp for document queries, save-contact. CA और टैक्स कंसल्टेंट के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for CA and Tax Consultants',
    lead: 'Clients call their CA a few times a year, at GST return dates and ITR season. If your number, services and office location are saved on their phone as one card, the call comes to you. A LiveCard card does that in one tap.',
    hi: 'CA, GST, ITR और टैक्स कंसल्टेंट के लिए फ़्री डिजिटल विज़िटिंग कार्ड। क्लाइंट एक टैप में आपका नंबर सेव करे और ज़रूरत पर WhatsApp करे।',
    secTitle: 'What clients look for on a CA’s card',
    sec: `<ul class="f"><li><b>Services:</b> GST registration and returns, ITR filing, audit, company and firm registration, accounting.</li><li><b>Office address</b> with a map pin and office timings.</li><li><b>WhatsApp button</b> so clients can send documents and questions.</li><li><b>Email</b> for formal communication.</li><li><b>Reminders:</b> note client calls and follow-ups in <a href="/dyname/crm/">Mini CRM &amp; FollowUp</a>.</li></ul><p>Show only details your professional rules allow you to publish, and never put client data on a public card.</p>`,
    feats: ['Services, qualifications and office timings', 'Call, WhatsApp, email and save-contact', 'Office map pin', 'QR for letterheads, reports and the office board', 'Follow-up reminders for client calls', 'Hindi and English'],
    faq: [['Can clients send documents from the card?', 'The card opens WhatsApp and email with you; clients send documents there as they do today.'], ['Can my staff get cards with the firm name?', 'Yes. Corporate cards give every staff member a card in the firm design.']],
    rel: ['personal-website', 'crm', 'corporate-visiting-cards', 'digital-visiting-card-for-insurance-agents'] },

  advocates: {
    mockHtml: mkCard('⚖️', 'Adv. Sunil Chauhan', 'Civil · Criminal · Property · District Court', 'adv-sunil-chauhan', ['📞 Call', '💬 WhatsApp', '📍 Chamber', '💾 Save']),
    title: 'Digital Visiting Card for Advocates & Lawyers – Free | LiveCard.in',
    desc: 'Free digital visiting card for advocates and lawyers: practice areas, chamber and court location, call and WhatsApp buttons, save-contact. वकील के लिए डिजिटल विज़िटिंग कार्ड।',
    h1: 'Digital Visiting Card for Advocates and Lawyers',
    lead: 'Clients and their families often need to find a lawyer’s chamber in a crowded court complex, or call back weeks later. A LiveCard card keeps your name, practice areas, chamber location and number in their phone.',
    hi: 'वकीलों के लिए फ़्री डिजिटल विज़िटिंग कार्ड: प्रैक्टिस एरिया, चैंबर और कोर्ट का पता, कॉल और WhatsApp बटन, नंबर सेव करने का बटन।',
    secTitle: 'A simple, professional card',
    sec: `<ul class="f"><li><b>Practice areas</b> such as civil, criminal, family, property or consumer matters.</li><li><b>Chamber and court</b> with a map pin and timings.</li><li><b>Call and WhatsApp</b> for appointments.</li><li><b>Save-contact button</b> so clients store your number correctly.</li></ul><p>Keep the card factual and in line with the advertising rules that apply to your profession; LiveCard shows only what you write.</p>`,
    feats: ['Name, enrolment details you choose to show and practice areas', 'Chamber and court location', 'Call, WhatsApp and save-contact', 'QR for your letterhead and chamber board', 'Hindi and English', 'Edit any time, same link'],
    faq: [['Can I show both my chamber and the court where I sit?', 'Yes. Add both addresses with map pins.'], ['Can I keep it plain without offers or photos?', 'Yes. Choose a simple design and add only your details.']],
    rel: ['personal-website', 'digital-visiting-card-for-ca-tax-consultants', 'online-visiting-card', 'digital-visiting-card-bhopal'] },

  gyms: {
    mockHtml: mkCard('🏋️', 'Power House Gym', 'Gym · Zumba · Personal training', 'power-house-gym', ['📞 Call', '💬 WhatsApp', '🖼️ Photos', '📍 Map']),
    title: 'Digital Visiting Card for Gyms & Fitness Trainers – Free | LiveCard.in',
    desc: 'Free digital visiting card for gyms, yoga classes and personal trainers: timings, photos, plans enquiry on WhatsApp, map and Google review QR. जिम और ट्रेनर के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Gyms, Yoga and Fitness Trainers',
    lead: 'People join a gym after seeing photos, timings and a friend’s recommendation. A LiveCard card puts your photos, batches, location and WhatsApp on one link that members forward to friends.',
    hi: 'जिम, योगा क्लास और पर्सनल ट्रेनर के लिए फ़्री डिजिटल कार्ड: समय, फ़ोटो, WhatsApp पर फ़ीस की पूछताछ, रास्ता और Google रिव्यू QR।',
    secTitle: 'How fitness businesses use it',
    sec: `<ul class="f"><li><b>Photos</b> of the gym floor, machines and classes.</li><li><b>Batches and timings</b> for men, women, yoga or zumba.</li><li><b>WhatsApp enquiries</b> for plans and trial sessions.</li><li><b>Google reviews</b> with a <a href="/dyname/google-review-qr/">review QR</a> at the reception.</li><li><b>Offers</b> for New Year and festivals with <a href="/dyname/greeting-cards/">offer cards</a>.</li></ul>`,
    feats: ['Photos, batches and timings', 'WhatsApp and Call buttons', 'Map button', 'Google review QR for reception', 'Festival and New Year offer cards', 'Hindi and English'],
    faq: [['Can personal trainers without a gym make a card?', 'Yes. Leave the address out and show the areas or gyms where you train.']],
    rel: ['google-review-qr', 'greeting-cards', 'digital-visiting-card-for-beauty-parlour', 'personal-website'] },

  jewellers: {
    mockHtml: mkCard('💍', 'Shree Ganesh Jewellers', 'Gold · Silver · Bridal sets', 'shree-ganesh-jewellers', ['📞 Call', '💬 WhatsApp', '🖼️ Designs', '📍 Showroom']),
    title: 'Digital Visiting Card for Jewellers – Free | LiveCard.in',
    desc: 'Free digital visiting card for jewellery showrooms: design photos, showroom map, WhatsApp enquiries, festival offers and save-contact. ज्वेलर्स के लिए डिजिटल विज़िटिंग कार्ड।',
    h1: 'Digital Visiting Card for Jewellers',
    lead: 'Jewellery buyers compare designs at home with family before they come back to buy. A LiveCard card with your design photos, showroom location and WhatsApp keeps your showroom in that family discussion.',
    hi: 'ज्वेलरी शोरूम के लिए फ़्री डिजिटल कार्ड: डिज़ाइन की फ़ोटो, शोरूम का रास्ता, WhatsApp पर पूछताछ, त्योहार के ऑफ़र और नंबर सेव करने का बटन।',
    secTitle: 'Show designs, get the visit',
    sec: `<ul class="f"><li><b>Design gallery:</b> bridal sets, rings, chains and silver items.</li><li><b>WhatsApp:</b> customers send a photo and ask about a design.</li><li><b>Showroom map pin</b> and timings.</li><li><b>Festival offers</b> for Dhanteras, Akshaya Tritiya and the wedding season with <a href="/dyname/greeting-cards/">offer cards</a>.</li><li><b>Trust:</b> show the certifications you hold, in your own words.</li></ul>`,
    feats: ['Design photo gallery', 'WhatsApp and Call buttons', 'Showroom map and timings', 'Festival offer cards', 'QR for bills and boxes', 'Hindi and English'],
    faq: [['Should I put gold rates on the card?', 'You can, but rates change daily. Many jewellers ask customers to WhatsApp for today’s rate instead.']],
    rel: ['greeting-cards', 'mini-store', 'digital-visiting-card-for-shops', 'digital-visiting-card-surat'] },

  photographers: {
    mockHtml: mkCard('📸', 'Click Studio', 'Wedding · Pre-wedding · Events', 'click-studio', ['📞 Call', '💬 WhatsApp', '🖼️ Portfolio', '💾 Save']),
    title: 'Digital Visiting Card & Portfolio for Photographers – Free | LiveCard.in',
    desc: 'Free digital visiting card and portfolio page for photographers and videographers: albums, services, WhatsApp booking enquiries and Instagram link. फ़ोटोग्राफ़र के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Photographers and Videographers',
    lead: 'Couples and families choose a photographer by looking at their work. A LiveCard card with your best photos, services and Instagram link turns every enquiry into a quick yes, right on WhatsApp.',
    hi: 'फ़ोटोग्राफ़र और वीडियोग्राफ़र के लिए फ़्री डिजिटल कार्ड और पोर्टफ़ोलियो: एल्बम, सर्विस, WhatsApp पर बुकिंग की पूछताछ और Instagram लिंक।',
    secTitle: 'Let your work speak',
    sec: `<ul class="f"><li><b>Portfolio:</b> wedding, pre-wedding, baby, product or event photos (with permission).</li><li><b>Services:</b> photography, videography, drone, albums.</li><li><b>Instagram and YouTube</b> buttons.</li><li><b>WhatsApp</b> for date and package enquiries.</li><li><b>Tie-ups:</b> send your card with <a href="/dyname/wedding-invitation-card/">wedding invitation</a> makers and decorators.</li></ul>`,
    feats: ['Photo gallery and portfolio page', 'Instagram and YouTube buttons', 'WhatsApp booking enquiries', 'Services list', 'QR for albums and studio board', 'Hindi and English'],
    faq: [['Can I link my Instagram page?', 'Yes. Add Instagram, YouTube and website buttons to your card.']],
    rel: ['portfolio-page', 'wedding-invitation-card', 'digital-visiting-card-for-beauty-parlour', 'personal-website'] },

  'travel-agents': {
    mockHtml: mkCard('✈️', 'Yatra Point Tours', 'Tours · Taxi · Tickets · Char Dham', 'yatra-point', ['📞 Call', '💬 WhatsApp', '🗺️ Packages', '📍 Office']),
    title: 'Digital Visiting Card for Travel Agents & Taxi Services – Free | LiveCard.in',
    desc: 'Free digital visiting card for travel agents, tour operators and taxi services: packages, vehicle photos, WhatsApp bookings and office map. ट्रैवल एजेंट और टैक्सी के लिए डिजिटल कार्ड।',
    h1: 'Digital Visiting Card for Travel Agents and Taxi Services',
    lead: 'A happy traveller is your best advertisement, but only if they still have your number next season. A LiveCard card with packages, vehicle photos and WhatsApp stays in their phone and gets forwarded to friends and family.',
    hi: 'ट्रैवल एजेंट, टूर ऑपरेटर और टैक्सी वालों के लिए फ़्री डिजिटल कार्ड: पैकेज, गाड़ियों की फ़ोटो, WhatsApp पर बुकिंग और ऑफ़िस का रास्ता।',
    secTitle: 'Bookings come from saved numbers',
    sec: `<ul class="f"><li><b>Packages:</b> pilgrimages, hill stations, weekend trips, airport drops.</li><li><b>Vehicle photos</b> and seating.</li><li><b>WhatsApp bookings</b> and enquiries.</li><li><b>Send after every trip</b> so the guest saves your number.</li><li><b>Car QR:</b> a <a href="/dyname/car-call-qr/">car call QR</a> on your vehicles.</li></ul>`,
    feats: ['Packages and vehicle photos', 'WhatsApp and Call buttons', 'Office map pin', 'QR for vehicles and brochures', 'Festival and season offers', 'Hindi and English'],
    faq: [['Can I show prices for packages?', 'You can add price lines and change them any time on the same link.']],
    rel: ['car-call-qr', 'digital-visiting-card-haridwar', 'digital-visiting-card-dehradun', 'digital-visiting-card-agra'] }
};
export const MORE_TRADE_NAMES = {
  'digital-visiting-card-for-ca-tax-consultants': 'For CA & Tax Consultants',
  'digital-visiting-card-for-advocates': 'For Advocates & Lawyers',
  'digital-visiting-card-for-gyms': 'For Gyms & Trainers',
  'digital-visiting-card-for-jewellers': 'For Jewellers',
  'digital-visiting-card-for-photographers': 'For Photographers',
  'digital-visiting-card-for-travel-agents': 'For Travel Agents & Taxi'
};

// Dec 25 2026 (John: "Visiting card design", "Ye keyword", "Or bhi soch ke keyword add karo", "Location India").
// India-wide pages for design / size / format / printing searches. Real LiveCard images only (LiveCard's own card, no customer data).
// The printed PVC/NFC card uses LiveCard's standard red-white design with the customer's name, QR and LC ID ("Physical card ka Purana Design hi thik hai"),
// so only the DIGITAL card offers theme colours. Prices: PVC ₹299, NFC ₹499, digital card free right now. Never "lifetime".
const IMG = (src, alt, w, h) => `<img src="${src}" alt="${alt}" width="${w}" height="${h}" loading="lazy" style="width:100%;height:auto;border-radius:14px;border:1px solid #e6e8ec;display:block;margin:10px 0">`;
const THEMES = [['red','लाल','#7a0a10,#d4141c 60%,#ff6a3d'],['blue','नीला','#0b2a6b,#1a56db 60%,#38bdf8'],['green','हरा','#064e3b,#059669 60%,#34d399'],['black','काला-गोल्ड','#0d0d0d,#262626 55%,#5c4a14'],['purple','बैंगनी','#3b0764,#7e22ce 60%,#c084fc'],['orange','नारंगी','#7c2d12,#ea580c 60%,#fbbf24'],['pink','गुलाबी','#831843,#db2777 60%,#f9a8d4'],['silver','सिल्वर','#1f2937,#6b7280 55%,#d1d5db'],['teal','फ़िरोज़ी','#134e4a,#0f8b84 60%,#5eead4'],['navy','गहरा नीला','#0a1226,#0f1b33 55%,#b8860b']];
const SWATCH = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin:10px 0">${THEMES.map(([k, hi, g]) => `<div style="border-radius:12px;overflow:hidden;border:1px solid #e6e8ec;font-size:13px;text-align:center"><div style="height:46px;background:linear-gradient(135deg,${g})"></div><div style="padding:4px">${k[0].toUpperCase() + k.slice(1)} · ${hi}</div></div>`).join('')}</div>`;
const STEPS2 = ['Tap “Create Free Card” and sign in with your mobile number','Add your name, business, number, address and logo or photo','Pick a theme colour, then share your card link or QR'];

export const DESIGN_PAGES = [
{slug:'visiting-card-design', go:'visiting',
 mockHtml: IMG('/dyname/img/livecard-digital-card-design-green.webp', 'LiveCard digital visiting card design in green theme', 500, 648),
 title:'Visiting Card Design Online Free – 10 Colour Themes, Logo & QR | LiveCard.in',
 desc:'Free visiting card design online for shops, professionals and businesses across India. Pick from 10 colour themes, add your logo and photo, get a card with link and QR. PVC ₹299, NFC ₹499. विज़िटिंग कार्ड डिज़ाइन।',
 h1:'Visiting Card Design: make yours online, free',
 lead:'A good visiting card design shows who you are in one look: your name, what you do, and how to reach you. With LiveCard you design the card on your phone, choose one of 10 colour themes, add your logo and photo, and get a live card with Call, WhatsApp and Map buttons that works anywhere in India.',
 hi:'मोबाइल से फ़्री में विज़िटिंग कार्ड डिज़ाइन कीजिए: 10 रंगों में से थीम चुनिए, अपना लोगो और फ़ोटो लगाइए, और लिंक व QR वाला कार्ड तुरंत तैयार। दुकान, डॉक्टर, एजेंट, हर बिज़नेस के लिए। छपा हुआ PVC कार्ड ₹299, NFC कार्ड ₹499।',
 secTitle:'10 colour themes for your card',
 sec:`<p>Every LiveCard digital card can use any of these themes. Change the colour any time from the Edit screen; your link and QR stay the same.</p>${SWATCH}
<h2>What makes a visiting card design work</h2>
<ul class="f"><li><b>Name and role first:</b> the eye reads the biggest line. Keep your name or shop name large and your work (for example "Mobile repair · Accessories") just below.</li><li><b>One clear way to contact:</b> a call button and a WhatsApp button do more than three printed numbers.</li><li><b>Logo or photo:</b> a shop logo builds trust for a business; a clear face photo works better for doctors, agents and freelancers.</li><li><b>Colour that matches your trade:</b> green or teal suits health and food, blue and navy suit finance and offices, red and orange suit shops and offers, black-gold suits jewellers and premium services.</li><li><b>Leave space:</b> fewer words read faster. Put the rest (services, photos, timings) in your mini website, which opens from the same card.</li></ul>
<h2>Printed card design</h2>
<p>Want a card for your pocket too? The <a href="/dyname/store/pvc-smart-card/">LiveCard PVC card (₹299)</a> and <a href="/dyname/store/nfc-smart-card/">NFC card (₹499)</a> are printed in LiveCard's standard red and white design with your name, your QR code and your LiveCard ID. Scanning or tapping it opens your digital card in the theme you chose.</p>
${IMG('/dyname/img/livecard-pvc-visiting-card-design.webp', 'LiveCard PVC visiting card design, front and back', 933, 570)}`,
 feats:['10 colour themes, change any time','Your logo, photo and business details','Call, WhatsApp, email, map and save-contact buttons','Mini website with services and photos on the same link','Hindi and English on the same card','Printed PVC (₹299) or NFC (₹499) card with your QR'],
 steps:STEPS2,
 faq:[['Is visiting card design free on LiveCard?','Yes. Designing and sharing the digital visiting card is free right now. The printed PVC (₹299) and NFC (₹499) cards are paid.'],['Can I design a visiting card on my mobile?','Yes. Everything works in your phone browser or in the LiveCard Android app. No computer or design software is needed.'],['How many designs or colours can I choose from?','The digital card has 10 colour themes: red, blue, green, black-gold, purple, orange, pink, silver, teal and navy. You add your own logo or photo.'],['Can I change the design later?','Yes. Change the theme, photo or details any time. Your link and QR code do not change.'],['Is the printed PVC card in my chosen colour?','No. The PVC and NFC cards use LiveCard\'s standard red and white print design with your name, QR and LiveCard ID. The digital card they open shows your chosen theme.'],['Can I get a visiting card design in Hindi?','Yes. You can write your card in Hindi, English or both.']],
 rel:['visiting-card-format','visiting-card-size','visiting-card-maker','pvc-visiting-card']},

{slug:'visiting-card-size', go:'visiting',
 mockHtml: `<div class="mk" style="text-align:center"><div style="margin:0 auto;width:90%;aspect-ratio:3.5/2;border:2px dashed #ED1C24;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:800;color:#b8121a">3.5 × 2 inch<br>89 × 51 mm</div><div style="margin:12px auto 0;width:78%;aspect-ratio:85.6/53.98;background:linear-gradient(135deg,#7a0a10,#d4141c 60%,#ff6a3d);border-radius:10px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800">PVC / ATM size<br>85.6 × 54 mm</div></div>`,
 title:'Visiting Card Size in India – Inches, mm, Pixels & PVC Card Size | LiveCard.in',
 desc:'Standard visiting card size in India is 3.5 × 2 inch (89 × 51 mm). PVC/ATM card size is 85.6 × 54 mm. Bleed, safe area, pixels at 300 DPI and QR size, all in one table. विज़िटिंग कार्ड का साइज़।',
 h1:'Visiting Card Size: inches, mm and pixels',
 lead:'The most common visiting card size in India is 3.5 × 2 inches (about 89 × 51 mm). PVC cards, like ATM cards, are a little smaller at 85.6 × 54 mm. Use the table below before you send a design to a printer, so nothing important gets cut off.',
 hi:'भारत में सबसे आम विज़िटिंग कार्ड साइज़ 3.5 × 2 इंच (लगभग 89 × 51 mm) है। PVC कार्ड ATM कार्ड जितना होता है: 85.6 × 54 mm। प्रिंट से पहले bleed और safe area का ध्यान रखें, ताकि नाम या नंबर न कटे।',
 secTitle:'Visiting card size chart',
 sec:`<table><tr><th>Card</th><th>Inches</th><th>Millimetres</th><th>Pixels at 300 DPI</th></tr><tr><td>Standard visiting card (India)</td><td>3.5 × 2</td><td>89 × 51</td><td>1050 × 600</td></tr><tr><td>Same card with 0.125 in bleed on each side</td><td>3.75 × 2.25</td><td>95 × 57</td><td>1125 × 675</td></tr><tr><td>European size</td><td>3.35 × 2.17</td><td>85 × 55</td><td>1004 × 650</td></tr><tr><td>PVC / ATM card (ISO ID-1), used by LiveCard PVC and NFC cards</td><td>3.37 × 2.13</td><td>85.6 × 54</td><td>1011 × 638</td></tr></table>
<h2>Bleed, safe area and QR size</h2>
<ul class="f"><li><b>Bleed:</b> extend the background about 3 mm (0.125 in) past every edge, because cutting is never perfectly exact.</li><li><b>Safe area:</b> keep your name, number and logo at least 3 mm inside the edge.</li><li><b>Resolution:</b> design at 300 DPI. A phone screenshot is usually too small for clean print.</li><li><b>QR code:</b> print it at least about 2 cm wide with a white border so phone cameras read it easily.</li><li><b>Paper:</b> 300 to 350 GSM card stock feels solid; PVC is stronger and does not bend.</li></ul>
<h2>A digital card has no size limit</h2>
<p>A <a href="/dyname/digital-visiting-card/">digital visiting card</a> fits every phone screen by itself, so you never worry about cutting or margins. LiveCard's <a href="/dyname/store/pvc-smart-card/">PVC card (₹299)</a> and <a href="/dyname/store/nfc-smart-card/">NFC card (₹499)</a> are printed at the standard 85.6 × 54 mm card size with your QR, so they fit any wallet card slot.</p>`,
 feats:['Standard India size: 3.5 × 2 inch (89 × 51 mm)','PVC/ATM size: 85.6 × 54 mm','Pixel sizes for 300 DPI printing','Bleed and safe-area guide','Minimum QR print size','Digital card that fits every phone'],
 steps:STEPS2,
 faq:[['What is the standard visiting card size in India?','3.5 × 2 inches, which is about 89 × 51 mm. Most printers in India use this size.'],['What is the visiting card size in pixels?','At 300 DPI it is 1050 × 600 pixels, or 1125 × 675 pixels with bleed.'],['What size is a PVC visiting card?','A PVC card is the same size as an ATM card: 85.6 × 54 mm (about 3.37 × 2.13 inches). LiveCard PVC and NFC cards use this size.'],['What size should the QR code be on a visiting card?','At least about 2 cm wide, with some white space around it.'],['Does a digital visiting card have a size?','No. It adjusts to the phone screen, so there is nothing to cut or resize.']],
 rel:['visiting-card-design','visiting-card-format','pvc-visiting-card','qr-code-visiting-card']},

{slug:'visiting-card-format', go:'visiting',
 mockHtml: mkCard('RK', 'Rakesh Kumar', 'Property Advisor · Plots & Flats', 'rakesh-kumar', ['📞 Call', '💬 WhatsApp', '📍 Office', '💾 Save']),
 title:'Visiting Card Format – What to Write, Templates by Profession | LiveCard.in',
 desc:'Visiting card format with examples: what to write on a visiting card, in what order, and ready templates for shops, doctors, advocates, agents and freelancers. Make it free online. विज़िटिंग कार्ड में क्या लिखें।',
 h1:'Visiting Card Format: what to write and in what order',
 lead:'A visiting card has very little space, so the order of information matters. Follow this format: name, what you do, contact, location, and one line that makes people remember you. Below are ready templates for common professions in India that you can copy into LiveCard.',
 hi:'विज़िटिंग कार्ड का सही फ़ॉर्मेट: सबसे ऊपर नाम, फिर काम या पद, फिर मोबाइल और WhatsApp, फिर पता, और एक लाइन जो आपको याद रखवाए। नीचे दुकान, डॉक्टर, वकील, एजेंट और फ़्रीलांसर के तैयार टेम्पलेट हैं।',
 secTitle:'The basic visiting card format',
 sec:`<ol><li><b>Name</b> (or shop name), the largest line</li><li><b>Role or business</b>, for example "Chartered Accountant" or "Mobile repair · Accessories"</li><li><b>Mobile and WhatsApp</b>, one number is clearer than three</li><li><b>Email and website</b>, if you use them</li><li><b>Address or area</b>, with a map link on a digital card</li><li><b>One line that sells</b>, for example "Same-day repair" or "20 years of experience"</li><li><b>QR code</b>, so people can save your number in one scan</li></ol>
<h2>Templates by profession</h2>
<table><tr><th>Profession</th><th>Line 2 (what you do)</th><th>Extra line</th></tr><tr><td>Shop / retailer</td><td>Kirana · Garments · Mobile accessories</td><td>Home delivery, timings, UPI accepted</td></tr><tr><td><a href="/dyname/digital-visiting-card-for-doctors/">Doctor / clinic</a></td><td>MBBS, MD · Child specialist</td><td>OPD timings, appointment number</td></tr><tr><td><a href="/dyname/digital-visiting-card-for-advocates/">Advocate</a></td><td>Advocate · Civil & property matters</td><td>Court name, chamber number</td></tr><tr><td><a href="/dyname/digital-visiting-card-for-property-dealers/">Property dealer</a></td><td>Property Advisor · Plots & flats</td><td>Areas you cover, RERA number if you have one</td></tr><tr><td><a href="/dyname/digital-visiting-card-for-insurance-agents/">Insurance agent</a></td><td>Insurance Advisor · Life & health</td><td>Companies you represent</td></tr><tr><td>Freelancer / designer</td><td>Graphic designer · Logos & social posts</td><td>Portfolio link</td></tr></table>
<h2>Common mistakes</h2>
<ul class="f"><li>Too many numbers and emails, so nobody knows which one to use.</li><li>Tiny text that cannot be read without zooming.</li><li>No WhatsApp, though most Indian customers message first.</li><li>Old details: on paper you reprint, on LiveCard you just edit the card.</li></ul>`,
 feats:['Ready format you can follow line by line','Templates for shops, doctors, advocates, agents and freelancers','Call, WhatsApp and map buttons instead of plain text','Services, photos and timings in the mini website','Hindi and English on the same card','QR code and link for sharing'],
 steps:STEPS2,
 faq:[['What should be written on a visiting card?','Your name, your role or business, mobile and WhatsApp number, email or website if any, address or area, and a QR code.'],['What is the correct order of a visiting card format?','Name first, then role or business, then contact details, then address, then one line about what makes you different.'],['Is there a visiting card template I can use?','Yes. Use the profession templates on this page, then make your card free on LiveCard and fill in your own details.'],['Should I put my photo on a visiting card?','For doctors, agents, advocates and freelancers a clear photo builds trust. Shops usually do better with a logo.'],['Can I write my visiting card in Hindi?','Yes. LiveCard cards can show Hindi, English or both.']],
 rel:['visiting-card-design','visiting-card-size','visiting-card-maker','online-visiting-card']},

{slug:'visiting-card-printing-online', go:'visiting', cta:'/dyname/store/', ctaText:'Order PVC / NFC Card',
 mockHtml: IMG('/dyname/img/livecard-pvc-visiting-card-design.webp', 'LiveCard PVC visiting card printed front and back', 933, 570),
 title:'Visiting Card Printing Online – PVC ₹299, NFC ₹499, Free Home Delivery | LiveCard.in',
 desc:'Order visiting card printing online: strong PVC card with your QR for ₹299 or NFC tap card for ₹499, plus delivery charges anywhere in India. Pay online with UPI. ऑनलाइन विज़िटिंग कार्ड प्रिंटिंग।',
 h1:'Visiting Card Printing Online, delivered across India',
 lead:'Skip the trip to the print shop. Make your LiveCard digital card, choose a PVC or NFC card in the store, and pay online. Your card is printed with your name, your own QR code and your LiveCard ID, with delivery charges extra to your home anywhere in India, with courier tracking.',
 hi:'प्रिंटिंग की दुकान जाने की ज़रूरत नहीं। LiveCard पर अपना डिजिटल कार्ड बनाइए, स्टोर में PVC (₹299) या NFC (₹499) कार्ड चुनिए और ऑनलाइन पेमेंट कीजिए। कार्ड आपके नाम, QR और LiveCard ID के साथ छपकर पूरे भारत में डिलीवरी शुल्क अलग से से आता है।',
 secTitle:'What you can order',
 sec:`<table><tr><th>Card</th><th>Price</th><th>What it does</th></tr><tr><td><a href="/dyname/store/pvc-smart-card/">LiveCard PVC card</a></td><td>₹299</td><td>Strong ATM-size card; scanning its QR opens your live card</td></tr><tr><td><a href="/dyname/store/nfc-smart-card/">LiveCard NFC card</a></td><td>₹499</td><td>Tap it on a phone to open your card, QR for other phones</td></tr><tr><td><a href="/dyname/digital-visiting-card/">Digital card</a></td><td>Free right now</td><td>Link and QR to share on WhatsApp and social media</td></tr></table>
<h2>Why print a smart card instead of 500 paper cards</h2>
<ul class="f"><li><b>No reprinting:</b> change your number or address on LiveCard and the same printed QR opens the new details.</li><li><b>One card does the job:</b> people scan or tap it and save your number on their own phone, so you do not hand out a card every time.</li><li><b>Strong:</b> PVC does not tear or bend in a wallet.</li><li><b>Trust:</b> the card carries a ✔ Verified tag, and you also get a QR sticker for your counter or office.</li></ul>
<h2>How ordering works</h2>
<p>Pay online through Razorpay with UPI, debit or credit card, or net banking. The card is printed in LiveCard's standard red and white design at the standard 85.6 × 54 mm card size and delivered to your home (delivery charges extra), and the courier tracking number is added when it ships. See the <a href="/dyname/visiting-card-size/">visiting card size guide</a> if you also print paper cards with your QR.</p>`,
 feats:['PVC card ₹299 with your QR code','NFC tap card ₹499','Printed with your name, QR and LiveCard ID','✔ Verified tag and QR sticker for your office','Pay online with UPI, card or net banking','Courier delivery with tracking anywhere in India'],
 steps:['Make your free LiveCard digital card','Open the LiveCard store and choose the PVC (₹299) or NFC (₹499) card','Pay online; the card is printed and delivered to your home (delivery charges extra)'],
 faq:[['How much does visiting card printing cost on LiveCard?','The PVC card is ₹299 and the NFC card is ₹499, plus delivery charges. The digital card they open is free right now.'],['Do you deliver all over India?','Yes. Delivery charges are extra to any address in India, with courier tracking.'],['Can I choose my own print design?','The printed card uses LiveCard\'s standard red and white design with your name, QR and LiveCard ID. Your digital card can use any of 10 colour themes.'],['How do I pay?','Online through Razorpay: UPI, debit or credit card, or net banking.'],['What if my number changes after printing?','Edit your LiveCard. The printed QR and NFC chip open your updated card, so there is no reprint.']],
 noFree:true,
 rel:['pvc-visiting-card','nfc-visiting-card','smart-visiting-card','visiting-card-design']}
];
export const DESIGN_NAMES = {
  'visiting-card-design': 'Visiting Card Design',
  'visiting-card-size': 'Visiting Card Size',
  'visiting-card-format': 'Visiting Card Format',
  'visiting-card-printing-online': 'Visiting Card Printing Online'
};
