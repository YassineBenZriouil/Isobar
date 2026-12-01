/**
 * Trimmed real responses captured 2026-12-01 from the live endpoints (see docs/API-PROVIDERS.md).
 * Typed `unknown` so tests go through the same Zod parse as production.
 */

export const forecastSydney: unknown = {
  "latitude": -33.848858,
  "longitude": 151.19551,
  "utc_offset_seconds": 39600,
  "timezone": "Australia/Sydney",
  "timezone_abbreviation": "GMT+11",
  "elevation": 69.0,
  "current_units": {
    "time": "unixtime",
    "interval": "seconds",
    "temperature_2m": "°C",
    "relative_humidity_2m": "%",
    "apparent_temperature": "°C",
    "is_day": "",
    "precipitation": "mm",
    "weather_code": "wmo code",
    "cloud_cover": "%",
    "pressure_msl": "hPa",
    "wind_speed_10m": "km/h",
    "wind_direction_10m": "°",
    "wind_gusts_10m": "km/h",
    "visibility": "m",
    "uv_index": ""
  },
  "current": {
    "time": 1796123700,
    "interval": 900,
    "temperature_2m": 19.5,
    "relative_humidity_2m": 76,
    "apparent_temperature": 18.2,
    "is_day": 0,
    "precipitation": 0.0,
    "weather_code": 0,
    "cloud_cover": 0,
    "pressure_msl": 1020.2,
    "wind_speed_10m": 20.4,
    "wind_direction_10m": 27,
    "wind_gusts_10m": 43.2,
    "visibility": 29240.0,
    "uv_index": 0.0
  },
  "hourly_units": {
    "time": "unixtime",
    "temperature_2m": "°C",
    "apparent_temperature": "°C",
    "precipitation_probability": "%",
    "precipitation": "mm",
    "weather_code": "wmo code",
    "wind_speed_10m": "km/h",
    "wind_gusts_10m": "km/h",
    "wind_direction_10m": "°",
    "relative_humidity_2m": "%",
    "cloud_cover": "%",
    "uv_index": "",
    "visibility": "m",
    "is_day": ""
  },
  "hourly": {
    "time": [
      1796122800,
      1796126400,
      1796130000
    ],
    "temperature_2m": [
      19.5,
      19.2,
      18.9
    ],
    "apparent_temperature": [
      18.1,
      18.1,
      18.2
    ],
    "precipitation_probability": [
      0,
      0,
      0
    ],
    "precipitation": [
      0.0,
      0.0,
      0.0
    ],
    "weather_code": [
      0,
      0,
      0
    ],
    "wind_speed_10m": [
      20.9,
      18.7,
      15.9
    ],
    "wind_gusts_10m": [
      43.2,
      42.1,
      37.8
    ],
    "wind_direction_10m": [
      28,
      23,
      14
    ],
    "relative_humidity_2m": [
      75,
      77,
      77
    ],
    "cloud_cover": [
      0,
      0,
      0
    ],
    "uv_index": [
      0.0,
      0.0,
      0.0
    ],
    "visibility": [
      29240.0,
      29240.0,
      29220.0
    ],
    "is_day": [
      0,
      0,
      0
    ]
  },
  "daily_units": {
    "time": "unixtime",
    "weather_code": "wmo code",
    "temperature_2m_max": "°C",
    "temperature_2m_min": "°C",
    "apparent_temperature_max": "°C",
    "apparent_temperature_min": "°C",
    "precipitation_probability_max": "%",
    "precipitation_sum": "mm",
    "wind_speed_10m_max": "km/h",
    "wind_gusts_10m_max": "km/h",
    "wind_direction_10m_dominant": "°",
    "uv_index_max": "",
    "sunrise": "unixtime",
    "sunset": "unixtime",
    "daylight_duration": "s"
  },
  "daily": {
    "time": [
      1796043600,
      1796130000
    ],
    "weather_code": [
      51,
      2
    ],
    "temperature_2m_max": [
      22.2,
      29.5
    ],
    "temperature_2m_min": [
      17.2,
      16.6
    ],
    "apparent_temperature_max": [
      21.8,
      32.5
    ],
    "apparent_temperature_min": [
      16.6,
      16.7
    ],
    "precipitation_probability_max": [
      23,
      0
    ],
    "precipitation_sum": [
      0.1,
      0.0
    ],
    "wind_speed_10m_max": [
      21.9,
      20.1
    ],
    "wind_gusts_10m_max": [
      50.0,
      48.2
    ],
    "wind_direction_10m_dominant": [
      57,
      25
    ],
    "uv_index_max": [
      6.65,
      9.25
    ],
    "sunrise": [
      1796063853,
      1796150244
    ],
    "sunset": [
      1796115065,
      1796201517
    ],
    "daylight_duration": [
      51197.93,
      51259.19
    ]
  }
};

export const airQualityLondon: unknown = {
  "latitude": 51.5,
  "longitude": -0.10000038,
  "utc_offset_seconds": 0,
  "timezone": "Europe/London",
  "timezone_abbreviation": "GMT",
  "elevation": 29.0,
  "current_units": {
    "time": "unixtime",
    "interval": "seconds",
    "european_aqi": "EAQI",
    "us_aqi": "USAQI",
    "pm2_5": "μg/m³",
    "pm10": "μg/m³",
    "carbon_monoxide": "μg/m³",
    "nitrogen_dioxide": "μg/m³",
    "ozone": "μg/m³",
    "sulphur_dioxide": "μg/m³",
    "uv_index": "",
    "alder_pollen": "grains/m³",
    "birch_pollen": "grains/m³",
    "grass_pollen": "grains/m³",
    "mugwort_pollen": "grains/m³",
    "olive_pollen": "grains/m³",
    "ragweed_pollen": "grains/m³"
  },
  "current": {
    "time": 1796122800,
    "interval": 3600,
    "european_aqi": 27,
    "us_aqi": 30,
    "pm2_5": 2.2,
    "pm10": 3.7,
    "carbon_monoxide": 160.0,
    "nitrogen_dioxide": 15.1,
    "ozone": 58.0,
    "sulphur_dioxide": 0.8,
    "uv_index": 0.15,
    "alder_pollen": 0.0,
    "birch_pollen": 0.0,
    "grass_pollen": 0.0,
    "mugwort_pollen": 0.0,
    "olive_pollen": 0.0,
    "ragweed_pollen": 0.0
  },
  "hourly_units": {
    "time": "unixtime",
    "european_aqi": "EAQI",
    "us_aqi": "USAQI",
    "pm2_5": "μg/m³",
    "pm10": "μg/m³"
  },
  "hourly": {
    "time": [
      1796122800,
      1796126400,
      1796130000
    ],
    "european_aqi": [
      27,
      24,
      22
    ],
    "us_aqi": [
      30,
      29,
      28
    ],
    "pm2_5": [
      2.2,
      2.3,
      2.3
    ],
    "pm10": [
      3.7,
      3.7,
      4.0
    ]
  }
};

export const airQualityNewYork: unknown = {
  "latitude": 40.699997,
  "longitude": -74.0,
  "utc_offset_seconds": -18000,
  "timezone": "America/New_York",
  "timezone_abbreviation": "GMT-5",
  "elevation": 27.0,
  "current_units": {
    "time": "unixtime",
    "interval": "seconds",
    "european_aqi": "EAQI",
    "us_aqi": "USAQI",
    "pm2_5": "μg/m³",
    "pm10": "μg/m³",
    "carbon_monoxide": "μg/m³",
    "nitrogen_dioxide": "μg/m³",
    "ozone": "μg/m³",
    "sulphur_dioxide": "μg/m³",
    "uv_index": "",
    "alder_pollen": "grains/m³",
    "birch_pollen": "grains/m³",
    "grass_pollen": "grains/m³",
    "mugwort_pollen": "grains/m³",
    "olive_pollen": "grains/m³",
    "ragweed_pollen": "grains/m³"
  },
  "current": {
    "time": 1796122800,
    "interval": 3600,
    "european_aqi": 52,
    "us_aqi": 27,
    "pm2_5": 8.6,
    "pm10": 8.7,
    "carbon_monoxide": 225.0,
    "nitrogen_dioxide": 46.8,
    "ozone": 10.0,
    "sulphur_dioxide": 2.0,
    "uv_index": 0.0,
    "alder_pollen": null,
    "birch_pollen": null,
    "grass_pollen": null,
    "mugwort_pollen": null,
    "olive_pollen": null,
    "ragweed_pollen": null
  },
  "hourly_units": {
    "time": "unixtime",
    "european_aqi": "EAQI",
    "us_aqi": "USAQI",
    "pm2_5": "μg/m³",
    "pm10": "μg/m³"
  },
  "hourly": {
    "time": [
      1796122800,
      1796126400,
      1796130000
    ],
    "european_aqi": [
      52,
      55,
      51
    ],
    "us_aqi": [
      27,
      28,
      29
    ],
    "pm2_5": [
      8.6,
      11.8,
      14.5
    ],
    "pm10": [
      8.7,
      11.9,
      14.6
    ]
  }
};

export const gridTwoPoints: unknown = [
  {
    "latitude": 51.51147,
    "longitude": -0.13078308,
    "utc_offset_seconds": 0,
    "timezone": "GMT",
    "timezone_abbreviation": "GMT",
    "elevation": 29.0,
    "current_units": {
      "time": "unixtime",
      "interval": "seconds",
      "temperature_2m": "°C",
      "wind_speed_10m": "km/h",
      "wind_direction_10m": "°",
      "cloud_cover": "%",
      "precipitation": "mm"
    },
    "current": {
      "time": 1796123700,
      "interval": 900,
      "temperature_2m": 11.4,
      "wind_speed_10m": 18.7,
      "wind_direction_10m": 202,
      "cloud_cover": 100,
      "precipitation": 0.05
    }
  },
  {
    "latitude": -33.848858,
    "longitude": 151.19551,
    "utc_offset_seconds": 0,
    "timezone": "GMT",
    "timezone_abbreviation": "GMT",
    "elevation": 69.0,
    "location_id": 1,
    "current_units": {
      "time": "unixtime",
      "interval": "seconds",
      "temperature_2m": "°C",
      "wind_speed_10m": "km/h",
      "wind_direction_10m": "°",
      "cloud_cover": "%",
      "precipitation": "mm"
    },
    "current": {
      "time": 1796123700,
      "interval": 900,
      "temperature_2m": 19.5,
      "wind_speed_10m": 20.4,
      "wind_direction_10m": 27,
      "cloud_cover": 0,
      "precipitation": 0.0
    }
  }
];

export const geocodingParis: unknown = {
  "results": [
    {
      "id": 2988507,
      "name": "Paris",
      "latitude": 48.85341,
      "longitude": 2.3488,
      "elevation": 42.0,
      "feature_code": "PPLC",
      "country_code": "FR",
      "admin1_id": 3012874,
      "admin2_id": 2968815,
      "admin3_id": 2988506,
      "admin4_id": 6455259,
      "timezone": "Europe/Paris",
      "population": 2138551,
      "country_id": 3017382,
      "country": "France",
      "admin1": "Île-de-France Region",
      "admin2": "Paris Department",
      "admin3": "Paris",
      "admin4": "Paris"
    },
    {
      "id": 4717560,
      "name": "Paris",
      "latitude": 33.66094,
      "longitude": -95.55551,
      "elevation": 183.0,
      "feature_code": "PPLA2",
      "country_code": "US",
      "admin1_id": 4736286,
      "admin2_id": 4705086,
      "timezone": "America/Chicago",
      "population": 24782,
      "country_id": 6252001,
      "country": "United States",
      "admin1": "Texas",
      "admin2": "Lamar"
    }
  ]
};

export const radarMaps: unknown = {
  "version": "2.0",
  "generated": 1796123420,
  "host": "https://tilecache.rainviewer.com",
  "radar": {
    "past": [
      {
        "time": 1796122200,
        "path": "/v2/radar/20d12423b57d"
      },
      {
        "time": 1796122800,
        "path": "/v2/radar/1e67d78ccaeb"
      },
      {
        "time": 1796123400,
        "path": "/v2/radar/ec59de657580"
      }
    ],
    "nowcast": []
  },
  "satellite": {
    "infrared": []
  }
};

export const archiveLondonEra5: unknown = {
  "latitude": 51.5,
  "longitude": -0.25,
  "utc_offset_seconds": 0,
  "timezone": "Europe/London",
  "timezone_abbreviation": "GMT",
  "elevation": 29.0,
  "daily_units": {
    "time": "unixtime",
    "weather_code": "wmo code",
    "temperature_2m_max": "°C",
    "temperature_2m_min": "°C",
    "temperature_2m_mean": "°C",
    "precipitation_sum": "mm",
    "wind_speed_10m_max": "km/h",
    "wind_gusts_10m_max": "km/h"
  },
  "daily": {
    "time": [
      1795305600,
      1795392000,
      1795478400,
      1795564800,
      1795651200
    ],
    "weather_code": [
      3,
      3,
      51,
      3,
      null
    ],
    "temperature_2m_max": [
      7.7,
      7.0,
      6.8,
      null,
      null
    ],
    "temperature_2m_min": [
      2.9,
      0.7,
      1.9,
      null,
      null
    ],
    "temperature_2m_mean": [
      5.9,
      2.9,
      4.4,
      4.6,
      null
    ],
    "precipitation_sum": [
      0.0,
      0.0,
      0.1,
      0.0,
      null
    ],
    "wind_speed_10m_max": [
      22.5,
      13.2,
      17.2,
      20.2,
      null
    ],
    "wind_gusts_10m_max": [
      43.2,
      25.9,
      40.3,
      42.5,
      null
    ]
  }
};

/**
 * OpenWeatherMap /data/2.5/weather example from https://openweathermap.org/current (no key is
 * available in CI to capture a live one), with temperatures converted to units=metric (°C).
 */
export const openWeatherMapCurrent: unknown = {
  coord: { lon: 10.99, lat: 44.34 },
  weather: [{ id: 501, main: "Rain", description: "moderate rain", icon: "10d" }],
  base: "stations",
  main: { temp: 25.33, feels_like: 25.59, temp_min: 24.41, temp_max: 26.9, pressure: 1015, humidity: 64, sea_level: 1015, grnd_level: 933 },
  visibility: 10000,
  wind: { speed: 0.62, deg: 349, gust: 1.18 },
  rain: { "1h": 3.16 },
  clouds: { all: 100 },
  dt: 1661870592,
  sys: { type: 2, id: 2075663, country: "IT", sunrise: 1661834187, sunset: 1661882248 },
  timezone: 7200,
  id: 3163858,
  name: "Zocca",
  cod: 200,
};
