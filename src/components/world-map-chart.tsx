
"use client";

import React, { useState, useEffect } from "react";
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  ZoomableGroup
} from "react-simple-maps";

const geoUrl = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

const countryCoordinates: Record<string, [number, number]> = {
    "Afghanistan": [65, 33], "Albania": [20, 41], "Algeria": [3, 28], "Andorra": [1.5, 42.5],
    "Angola": [18.5, -12.5], "Antigua and Barbuda": [-61.8, 17.05], "Argentina": [-64, -34],
    "Armenia": [45, 40], "Australia": [133, -27], "Austria": [13.3333, 47.3333],
    "Azerbaijan": [47.5, 40.5], "Bahamas": [-77.35, 25.0343], "Bahrain": [50.55, 26],
    "Bangladesh": [90, 24], "Barbados": [-59.55, 13.1667], "Belarus": [28, 53],
    "Belgium": [4, 50.8333], "Belize": [-88.75, 17.25], "Benin": [2.25, 9.5], "Bhutan": [90.5, 27.5],
    "Bolivia": [-65, -17], "Bosnia and Herzegovina": [18, 44], "Botswana": [24, -22],
    "Brazil": [-55, -10], "Brunei Darussalam": [114.6667, 4.5], "Bulgaria": [25, 43],
    "Burkina Faso": [-2, 13], "Burundi": [30, -3.5], "Cambodia": [105, 13], "Cameroon": [12, 6],
    "Canada": [-102, 60], "Cape Verde": [-24, 16], "Central African Republic": [21, 7],
    "Chad": [19, 15], "Chile": [-71, -30], "China": [105, 35], "Colombia": [-72, 4],
    "Comoros": [44.25, -12.1667], "Congo": [15, -1], "Congo, The Democratic Republic of the": [25, 0],
    "Costa Rica": [-84, 10], "Cote D'Ivoire": [-5, 8], "Croatia": [15.5, 45.1667], "Cuba": [-80, 21.5],
    "Cyprus": [33, 35], "Czech Republic": [15, 49.75], "Denmark": [10, 56], "Djibouti": [43, 11.5],
    "Dominica": [-61.3333, 15.4167], "Dominican Republic": [-70.6667, 18.75], "Ecuador": [-78.5, -2],
    "Egypt": [30, 27], "El Salvador": [-88.9167, 13.8333], "Equatorial Guinea": [9, 2],
    "Eritrea": [39, 15], "Estonia": [26, 59], "Ethiopia": [38, 8], "Fiji": [175, -18],
    "Finland": [26, 64], "France": [2, 46], "Gabon": [11.75, -1], "Gambia": [-16.5667, 13.4667],
    "Georgia": [43.5, 42], "Germany": [9, 51], "Ghana": [-2, 8], "Greece": [22, 39],
    "Grenada": [-61.6667, 12.1167], "Guatemala": [-90.25, 15.5], "Guinea": [-10, 11],
    "Guinea-Bissau": [-15, 12], "Guyana": [-59, 5], "Haiti": [-72.4167, 19], "Honduras": [-86.5, 15],
    "Hungary": [19, 47], "Iceland": [-18, 65], "India": [77, 20], "Indonesia": [120, -5],
    "Iran, Islamic Republic Of": [53, 32], "Iraq": [44, 33], "Ireland": [-8, 53],
    "Italy": [12.8333, 42.8333], "Jamaica": [-77.5, 18.25], "Japan": [138, 36], "Jordan": [36, 31],
    "Kazakhstan": [68, 48], "Kenya": [38, 1], "Kiribati": [173, 1.4167], "Korea, Democratic People's Republic of": [127, 40],
    "Korea, Republic of": [127.5, 37], "Kuwait": [47.6581, 29.3375], "Kyrgyzstan": [75, 41],
    "Lao People's Democratic Republic": [105, 18], "Latvia": [25, 57], "Lebanon": [35.8333, 33.8333],
    "Lesotho": [28.5, -29.5], "Liberia": [-9.5, 6.5], "Libyan Arab Jamahiriya": [17, 25],
    "Liechtenstein": [9.5333, 47.1667], "Lithuania": [24, 56], "Luxembourg": [6.1667, 49.75],
    "Macedonia, The Former Yugoslav Republic of": [21.7453, 41.6086], "Madagascar": [47, -20],
    "Malawi": [34, -13.5], "Malaysia": [112.5, 2.5], "Maldives": [73, 3.25], "Mali": [-4, 17],
    "Malta": [14.5833, 35.8333], "Mauritania": [-12, 20], "Mauritius": [57.55, -20.2833],
    "Mexico": [-102, 23], "Moldova, Republic of": [29, 47], "Monaco": [7.4, 43.7333],
    "Mongolia": [105, 46], "Montenegro": [19, 42], "Morocco": [-5, 32], "Mozambique": [35, -18.25],
    "Myanmar": [98, 22], "Namibia": [17, -22], "Nauru": [166.9167, -0.5333], "Nepal": [84, 28],
    "Netherlands": [5.75, 52.5], "New Zealand": [174, -41], "Nicaragua": [-85, 13], "Niger": [8, 16],
    "Nigeria": [8, 10], "Norway": [10, 62], "Oman": [57, 21], "Pakistan": [70, 30], "Panama": [-80, 9],
    "Papua New Guinea": [147, -6], "Paraguay": [-58, -23], "Peru": [-76, -10], "Philippines": [122, 13],
    "Poland": [20, 52], "Portugal": [-8, 39.5], "Qatar": [51.25, 25.5], "Romania": [25, 46],
    "Russian Federation": [100, 60], "Russia": [100, 60], "Rwanda": [30, -2],
    "Saint Kitts and Nevis": [-62.75, 17.3333], "Saint Lucia": [-60.9667, 13.8833],
    "Saint Vincent and the Grenadines": [-61.2, 13.25], "Samoa": [-172.3333, -13.5833],
    "San Marino": [12.4167, 43.7667], "Sao Tome and Principe": [7, 1], "Saudi Arabia": [45, 25],
    "Senegal": [-14, 14], "Serbia and Montenegro": [21, 44], "Seychelles": [55.6667, -4.5833],
    "Sierra Leone": [-11.5, 8.5], "Singapore": [103.8, 1.3667], "Slovakia": [19.5, 48.6667],
    "Slovenia": [15, 46], "Solomon Islands": [159, -8], "Somalia": [49, 10], "South Africa": [24, -29],
    "Spain": [-4, 40], "Sri Lanka": [81, 7], "Sudan": [30, 15], "Suriname": [-56, 4],
    "Swaziland": [31.5, -26.5], "Sweden": [15, 62], "Switzerland": [8, 47], "Syrian Arab Republic": [38, 35],
    "Taiwan": [121, 23.5], "Tajikistan": [71, 39], "Tanzania, United Republic of": [35, -6],
    "Thailand": [100, 15], "Timor-Leste": [125.55, -8.55], "Togo": [1.1667, 8], "Tonga": [-175, -20],
    "Trinidad and Tobago": [-61, 11], "Tunisia": [9, 34], "Turkey": [35, 39], "Turkmenistan": [60, 40],
    "Tuvalu": [178, -8], "Uganda": [32, 1], "Ukraine": [32, 49], "United Arab Emirates": [54, 24],
    "United Kingdom": [-2, 54], "United States": [-97, 38], "Uruguay": [-56, -33], "Uzbekistan": [64, 41],
    "Vanuatu": [167, -16], "Venezuela": [-66, 8], "Vietnam": [106, 16], "Yemen": [48, 15],
    "Zambia": [30, -15], "Zimbabwe": [30, -20]
};

const getCountryCoords = (countryName: string): [number, number] | null => {
  return countryCoordinates[countryName] || null;
};

interface WorldMapChartProps {
  data: { name: string; value: number }[];
}

const WorldMapChart = ({ data }: WorldMapChartProps) => {
  const [isClient, setIsClient] = useState(false);
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<string | null>(null);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return null; // Render nothing on the server
  }

  const markers = (data || []).map(({ name, value }) => {
    const coords = getCountryCoords(name);
    if (!coords) return null;
    return { name, coordinates: coords, value };
  }).filter(Boolean) as { name: string; coordinates: [number, number], value: number }[];

  const getMarkerSize = (value: number) => {
    if (markers.length === 0) return 0.8;
    const allValues = markers.map(m => m.value);
    const maxValue = Math.max(...allValues);
    if (maxValue === 0) return 0.8;
    const minSize = 0.8;
    const maxSize = 1.8;
    return minSize + (value / maxValue) * (maxSize - minSize);
  };
  
  const getMarkerColor = (value: number) => {
    if (markers.length === 0) return "#22c55e"; // Default green
    const allValues = markers.map(m => m.value);
    const maxValue = Math.max(...allValues);
    if (maxValue === 0) return "#22c55e"; // Default green
    const intensity = value / maxValue;
    
    if (intensity > 0.7) return "#ef4444"; // Red
    if (intensity > 0.4) return "#f97316"; // Orange
    if (intensity > 0.2) return "#eab308"; // Yellow
    return "#22c55e"; // Green
  };

  return (
    <div className="w-full h-full bg-muted/30 dark:bg-slate-900 rounded-b-lg overflow-hidden relative">
      <ComposableMap
        projectionConfig={{ 
          scale: 147,
          rotation: [0, 0, 0]
        }}
        style={{ 
          width: "100%", 
          height: "100%",
          background: "transparent"
        }}
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge> 
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
          <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="2" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.3"/>
          </filter>
        </defs>
        
        <ZoomableGroup center={[0, 20]} zoom={1}>
          <Geographies geography={geoUrl}>
            {({ geographies }) =>
              geographies.map((geo) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  onMouseEnter={() => setHoveredCountry(geo.properties.NAME)}
                  onMouseLeave={() => setHoveredCountry(null)}
                  className="transition-colors cursor-pointer fill-slate-300 stroke-slate-400 hover:fill-slate-200 focus:outline-none dark:fill-slate-700 dark:stroke-slate-600 dark:hover:fill-slate-600"
                />
              ))
            }
          </Geographies>
          
          {markers.map(({ name, coordinates, value }) => {
            const size = getMarkerSize(value);
            const color = getMarkerColor(value);
            const isSelected = selectedMarker === name;
            
            return (
              <Marker 
                key={name} 
                coordinates={coordinates}
                onClick={() => setSelectedMarker(isSelected ? null : name)}
              >
                <g
                  transform={`translate(${-12 * size}, ${-24 * size}) scale(${size})`}
                  style={{ cursor: "pointer" }}
                  filter={isSelected ? "url(#glow)" : "url(#shadow)"}
                >
                  {/* Pin shadow */}
                  <path 
                    d="M12 22.5C17.3 17.8 20 13.8 20 10a8 8 0 1 0-16 0c0 3.8 2.7 7.8 8 12.5z" 
                    fill="#00000020"
                    transform="translate(1, 1)"
                  />
                  
                  {/* Pin body */}
                  <path 
                    d="M12 21.7C17.3 17 20 13 20 10a8 8 0 1 0-16 0c0 3 2.7 6.9 8 11.7z" 
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  
                  {/* Pin center circle */}
                  <circle 
                    cx="12" 
                    cy="10" 
                    r="3" 
                    fill="#ffffff"
                    stroke={color}
                    strokeWidth="1"
                  />
                  
                  {/* Value indicator */}
                  <circle 
                    cx="12" 
                    cy="10" 
                    r="1.5" 
                    fill={color}
                  />
                </g>
                
                {/* Country label */}
                <text
                  textAnchor="middle"
                  y={-35 * size}
                  className="fill-slate-700 dark:fill-slate-200 text-xs font-semibold pointer-events-none"
                  style={{ 
                    fontFamily: "system-ui",
                    fontSize: `${10 * size}px`,
                    textShadow: "0 1px 2px rgba(0,0,0,0.1)"
                  }}
                >
                  {name}
                </text>
                
                {/* Value label */}
                <text
                  textAnchor="middle"
                  y={-22 * size}
                  className="fill-slate-600 dark:fill-slate-300 text-xs font-medium pointer-events-none"
                  style={{ 
                    fontFamily: "system-ui",
                    fontSize: `${9 * size}px`,
                    textShadow: "0 1px 2px rgba(0,0,0,0.1)"
                  }}
                >
                  {value.toLocaleString()}
                </text>
                
                {/* Pulse animation for selected marker */}
                {isSelected && (
                  <circle
                    cx="0"
                    cy={-10 * size}
                    r="15"
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    opacity="0.6"
                  >
                    <animate
                      attributeName="r"
                      values="15;25;15"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.6;0.2;0.6"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
              </Marker>
            );
          })}
        </ZoomableGroup>
      </ComposableMap>
      
      {/* Legend */}
      <div className="absolute bottom-4 right-4 bg-background/80 dark:bg-card/80 backdrop-blur-sm rounded-lg p-3 shadow-lg border">
        <h3 className="text-sm font-semibold text-foreground mb-2">
          Value Range
        </h3>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <span className="text-xs text-muted-foreground">High (70%+)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-orange-500"></div>
            <span className="text-xs text-muted-foreground">Medium (40-70%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <span className="text-xs text-muted-foreground">Low (20-40%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span className="text-xs text-muted-foreground">Very Low (&lt;20%)</span>
          </div>
        </div>
      </div>
      
      {/* Selected marker info */}
      {selectedMarker && (
        <div className="absolute bottom-4 left-4 bg-background/80 dark:bg-card/80 backdrop-blur-sm rounded-lg p-4 shadow-lg border">
          <h3 className="font-semibold text-foreground mb-1">
            {selectedMarker}
          </h3>
          <p className="text-sm text-muted-foreground">
            Value: {markers.find(m => m.name === selectedMarker)?.value.toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
};

export default WorldMapChart;
