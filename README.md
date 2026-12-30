# Mileway

**Explore more. Drive smarter.**

Mileway is a web-based navigation platform designed to make everyday driving and long-distance travel more intuitive, efficient, and personalized. Built with future automotive infotainment integration in mind, Mileway combines traditional navigation with route-aware discovery and customizable interfaces.

## Vision

Mileway aims to turn navigation into more than simply getting from one destination to another. Whether commuting to work or traveling across the country, Mileway helps drivers discover what's ahead while minimizing unnecessary distractions and detours.

## Features

### Quick Nav
- GPS-based location detection
- Address autocomplete for starting points and destinations
- Interactive navigation map
- Driving directions and route visualization
- Estimated travel time, distance, and arrival time
- Live location tracking
- Manual starting-point selection

### Road Trip
- Custom starting points and destinations
- Interest-based attraction discovery
- Multiple intermediate stops
- National parks and natural landmarks
- Historical monuments and museums
- Scenic viewpoints and tourist attractions
- Custom search interests
- Admission information and ticket website links where available

### Find Gas Ahead
- One-touch gas station discovery
- Direction-aware station filtering
- Driving-distance comparisons
- Fuel stops integrated into existing routes

### Personalization
- Customizable interface colors
- Image-based color palette generation
- Persistent theme preferences
- Imperial and metric distance units
- Dark, high-contrast interface

## Technology Stack

| Technology | Purpose |
|------------|---------|
| HTML5 | Application structure |
| CSS3 | Responsive interface and theming |
| JavaScript | Application logic and navigation |
| MapLibre GL JS | Interactive map rendering |
| OpenFreeMap | Vector map tiles |
| OpenStreetMap | Geographic data |
| OSRM | Route calculation and distance comparisons |
| Photon | Address and location geocoding |
| Overpass API | Attraction and fuel station discovery |
| Geolocation API | Device location tracking |
| GitHub Pages | Static web hosting |

## Design Philosophy

Mileway is built around five core principles.

- **Simplicity** — Keep essential navigation controls accessible.
- **Efficiency** — Minimize unnecessary interactions and network requests.
- **Discovery** — Make meaningful destinations easier to find along existing routes.
- **Personalization** — Give drivers control over their visual experience.
- **Adaptability** — Support desktop, mobile, and future automotive displays.

## Project Structure

    Mileway/
    ├── index.html       # Main application interface
    ├── style.css        # Styling and responsive layouts
    ├── app.js           # Navigation and application logic
    ├── dark.json        # Custom map styling
    ├── sample.json      # Demonstration route
    ├── vendor/          # Third-party libraries and fonts
    └── README.md        # Project documentation

## Development Roadmap

### Core Navigation
- [x] Interactive map rendering
- [x] GPS location detection
- [x] Route calculation
- [x] Fuel station discovery
- [x] Road trip planning
- [x] Custom interface themes
- [ ] Automatic route recalculation
- [ ] Voice-guided navigation
- [ ] Alternative route selection
- [ ] Real-time traffic integration
- [ ] Offline map support

### Advanced Discovery
- [ ] Fuel price comparisons
- [ ] EV charging station discovery
- [ ] Restaurant and rest stop recommendations
- [ ] Attraction ratings and photographs
- [ ] Trip budget estimation
- [ ] Saved trips and favorite destinations
- [ ] Weather-aware route planning

### Automotive Integration
- [ ] Infotainment-optimized interface
- [ ] Vehicle fuel-level integration
- [ ] Steering wheel control support
- [ ] Voice assistant integration
- [ ] Custom automotive operating system integration

## Privacy

Mileway processes imported theme images locally and stores interface preferences on the user's device.

Mileway sends partial addresses to Photon after a brief typing pause and uses the selected match to set route coordinates.

Location coordinates, search queries, and route information may be transmitted to third-party mapping services to provide navigation functionality.

Mileway currently requires no user account.

## Development Status

**Active Development — Early Prototype**

Mileway is currently in its foundational development stage. Core navigation, location tracking, attraction discovery, and personalization features are implemented.

Routing accuracy, service availability, and performance depend on external geographic data providers. The application has not yet been validated for production automotive use.

## Acknowledgments

Mileway is powered by open-source mapping technologies and geographic data contributed by communities worldwide.

- [OpenStreetMap](https://www.openstreetmap.org/)
- [MapLibre](https://maplibre.org/)
- [OpenFreeMap](https://openfreemap.org/)
- [OSRM](https://project-osrm.org/)
- [Photon](https://github.com/komoot/photon)
- [Overpass API](https://overpass-api.de/)

---

**Mileway — Every mile has something worth discovering.**

## Live Demo

Experience Mileway directly in your browser.

### [Launch Mileway ↗](https://renzzle2005.github.io/Mileway/)

- No installation required
- Desktop and mobile compatibility
- Live GPS navigation with location permissions
- Hosted through GitHub Pages

> Mileway is currently in active development. Features and functionality may change as development progresses.
