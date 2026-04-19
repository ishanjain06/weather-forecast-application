const API_KEY = "b34eaed6fc630bbe43fda0b06dbdaf87"; // Replace with your OpenWeather API key
const WEATHER_BASE_URL = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_BASE_URL = "https://api.openweathermap.org/data/2.5/forecast";
const RECENT_CITIES_KEY = "weather-app-recent-cities";

const elements = {
    body: document.getElementById("appBody"),
    cityInput: document.getElementById("cityInput"),
    searchButton: document.getElementById("searchButton"),
    locationButton: document.getElementById("locationButton"),
    unitToggle: document.getElementById("unitToggle"),
    recentCities: document.getElementById("recentCities"),
    messageBox: document.getElementById("messageBox"),
    statusBadge: document.getElementById("statusBadge"),
    weatherAlert: document.getElementById("weatherAlert"),
    currentDate: document.getElementById("currentDate"),
    cityName: document.getElementById("cityName"),
    weatherSummary: document.getElementById("weatherSummary"),
    weatherIcon: document.getElementById("weatherIcon"),
    todayTemperature: document.getElementById("todayTemperature"),
    feelsLike: document.getElementById("feelsLike"),
    humidityValue: document.getElementById("humidityValue"),
    windValue: document.getElementById("windValue"),
    forecastGrid: document.getElementById("forecastGrid")
};

const state = {
    currentUnit: "C",
    currentWeatherMetric: null
};
const DEGREE = "\u00B0";

function init() {
    bindEvents();
    populateRecentCities();
}

function bindEvents() {
    elements.searchButton.addEventListener("click", () => {
        const city = elements.cityInput.value.trim();
        if (!city) {
            showMessage("Please enter a city name before searching.", "error");
            return;
        }

        fetchWeatherByCity(city);
    });

    elements.cityInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            elements.searchButton.click();
        }
    });

    elements.locationButton.addEventListener("click", () => {
        if (!navigator.geolocation) {
            showMessage("Geolocation is not supported in this browser.", "error");
            return;
        }

        setStatus("Detecting your location...");
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => fetchWeatherByCoordinates(coords.latitude, coords.longitude),
            () => {
                setStatus("Location blocked");
                showMessage("Unable to access your location. Please allow location access or search by city.", "error");
            }
        );
    });

    elements.recentCities.addEventListener("change", (event) => {
        const city = event.target.value;
        if (city) {
            elements.cityInput.value = city;
            fetchWeatherByCity(city);
        }
    });

    elements.unitToggle.addEventListener("click", toggleTodayTemperatureUnit);
}

function ensureApiKey() {
    if (!API_KEY || API_KEY === "PASTE_YOUR_API_KEY_HERE") {
        setStatus("API key needed");
        showMessage("Replace PASTE_YOUR_API_KEY_HERE in index.js with your own OpenWeather API key.", "error");
        return false;
    }

    return true;
}

async function fetchWeatherByCity(city) {
    if (!ensureApiKey()) {
        return;
    }

    showMessage(`Loading weather for ${city}...`, "info");
    setStatus("Fetching weather...");

    try {
        const weatherData = await fetchJson(`${WEATHER_BASE_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`);
        const forecastData = await fetchJson(`${FORECAST_BASE_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`);

        renderWeather(weatherData, forecastData);
        saveRecentCity(weatherData.name);
        populateRecentCities(weatherData.name);
        showMessage(`Weather loaded for ${weatherData.name}.`, "info");
        setStatus("Weather updated");
    } catch (error) {
        handleFetchError(error);
    }
}

async function fetchWeatherByCoordinates(lat, lon) {
    if (!ensureApiKey()) {
        return;
    }

    showMessage("Loading weather for your current location...", "info");

    try {
        const weatherData = await fetchJson(`${WEATHER_BASE_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);
        const forecastData = await fetchJson(`${FORECAST_BASE_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`);

        renderWeather(weatherData, forecastData);
        saveRecentCity(weatherData.name);
        populateRecentCities(weatherData.name);
        showMessage(`Weather loaded for your location: ${weatherData.name}.`, "info");
        setStatus("Location weather updated");
    } catch (error) {
        handleFetchError(error);
    }
}

async function fetchJson(url) {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok || String(data.cod) !== "200") {
        throw new Error(data.message || "Unable to fetch weather data.");
    }

    return data;
}

function renderWeather(weatherData, forecastData) {
    state.currentWeatherMetric = weatherData.main.temp;
    state.currentUnit = "C";

    const condition = weatherData.weather[0].main;
    const description = weatherData.weather[0].description;
    const icon = weatherData.weather[0].icon;
    const locationLabel = `${weatherData.name}, ${weatherData.sys.country}`;

    elements.currentDate.textContent = formatLongDate(new Date());
    elements.cityName.textContent = locationLabel;
    elements.weatherSummary.textContent = toSentenceCase(description);
    elements.weatherIcon.src = `https://openweathermap.org/img/wn/${icon}@2x.png`;
    elements.weatherIcon.alt = description;
    elements.weatherIcon.classList.remove("hidden");
    elements.todayTemperature.textContent = `${Math.round(weatherData.main.temp)}${DEGREE}C`;
    elements.feelsLike.textContent = `${Math.round(weatherData.main.feels_like)}${DEGREE}C`;
    elements.humidityValue.textContent = `${weatherData.main.humidity}%`;
    elements.windValue.textContent = `${weatherData.wind.speed} m/s`;
    elements.unitToggle.textContent = `Switch to ${DEGREE}F`;
    elements.unitToggle.setAttribute("aria-pressed", "false");

    updateTheme(condition);
    updateWeatherAlert(weatherData.main.temp, condition);
    renderForecast(forecastData.list);
}

function renderForecast(forecastItems) {
    const dailyCards = buildDailyForecast(forecastItems);

    if (!dailyCards.length) {
        elements.forecastGrid.innerHTML = `
            <article class="forecast-empty">Forecast data is currently unavailable.</article>
        `;
        return;
    }

    elements.forecastGrid.innerHTML = dailyCards.map((day) => `
        <article class="forecast-card">
            <p class="forecast-day">${day.day}</p>
            <p>${day.date}</p>
            <img src="https://openweathermap.org/img/wn/${day.icon}@2x.png" alt="${day.description}">
            <p class="forecast-temp">${Math.round(day.temp)}${DEGREE}C</p>
            <p>Humidity: ${day.humidity}%</p>
            <p>Wind: ${day.wind} m/s</p>
        </article>
    `).join("");
}

function buildDailyForecast(forecastItems) {
    const middayEntries = forecastItems.filter((item) => item.dt_txt.includes("12:00:00"));
    const selectedEntries = middayEntries.length ? middayEntries.slice(0, 5) : forecastItems.filter((_, index) => index % 8 === 0).slice(0, 5);

    return selectedEntries.map((item) => ({
        day: new Date(item.dt_txt).toLocaleDateString("en-US", { weekday: "short" }),
        date: new Date(item.dt_txt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        temp: item.main.temp,
        humidity: item.main.humidity,
        wind: item.wind.speed,
        icon: item.weather[0].icon,
        description: item.weather[0].description
    }));
}

function toggleTodayTemperatureUnit() {
    if (state.currentWeatherMetric === null) {
        showMessage("Search for a city first before changing the temperature unit.", "error");
        return;
    }

    const showingCelsius = state.currentUnit === "C";
    const nextTemp = showingCelsius ? celsiusToFahrenheit(state.currentWeatherMetric) : state.currentWeatherMetric;

    state.currentUnit = showingCelsius ? "F" : "C";
    elements.todayTemperature.textContent = `${Math.round(nextTemp)}${DEGREE}${state.currentUnit}`;
    elements.unitToggle.textContent = showingCelsius ? `Switch to ${DEGREE}C` : `Switch to ${DEGREE}F`;
    elements.unitToggle.setAttribute("aria-pressed", String(showingCelsius));
}

function updateTheme(condition) {
    const conditionClassMap = {
        Clear: "weather-clear",
        Clouds: "weather-clouds",
        Rain: "weather-rain",
        Drizzle: "weather-rain",
        Thunderstorm: "weather-thunderstorm",
        Snow: "weather-snow",
        Mist: "weather-mist",
        Fog: "weather-fog",
        Haze: "weather-haze"
    };

    const classesToRemove = [
        "weather-clear",
        "weather-clouds",
        "weather-rain",
        "weather-thunderstorm",
        "weather-snow",
        "weather-mist",
        "weather-fog",
        "weather-haze"
    ];

    elements.body.classList.remove(...classesToRemove);
    elements.body.classList.add(conditionClassMap[condition] || "weather-clear");
}

function updateWeatherAlert(temp, condition) {
    const alerts = [];

    if (temp >= 40) {
        alerts.push(`Extreme heat alert: today's temperature is above 40${DEGREE}C.`);
    }

    if (condition === "Rain" || condition === "Drizzle" || condition === "Thunderstorm") {
        alerts.push("Rainy conditions detected. Expect a darker, stormy dashboard theme.");
    }

    if (!alerts.length) {
        elements.weatherAlert.textContent = "";
        elements.weatherAlert.classList.add("hidden");
        return;
    }

    elements.weatherAlert.textContent = alerts.join(" ");
    elements.weatherAlert.classList.remove("hidden");
}

function handleFetchError(error) {
    clearWeatherOutput();
    setStatus("Request failed");

    const message = /city not found/i.test(error.message)
        ? "Invalid location. Please enter a valid city name."
        : "Could not load weather data right now. Check your API key, internet connection, or city name.";

    showMessage(message, "error");
}

function clearWeatherOutput() {
    elements.cityName.textContent = "Choose a city";
    elements.weatherSummary.textContent = "Current conditions will appear here.";
    elements.currentDate.textContent = "Waiting for a search";
    elements.todayTemperature.textContent = `--${DEGREE}C`;
    elements.feelsLike.textContent = "--";
    elements.humidityValue.textContent = "--";
    elements.windValue.textContent = "--";
    elements.weatherIcon.src = "";
    elements.weatherIcon.alt = "";
    elements.weatherIcon.classList.add("hidden");
    elements.forecastGrid.innerHTML = `
        <article class="forecast-empty">Search for a city to load the forecast cards.</article>
    `;
    elements.weatherAlert.classList.add("hidden");
    elements.weatherAlert.textContent = "";
}

function showMessage(message, type) {
    elements.messageBox.textContent = message;
    elements.messageBox.className = `message-box ${type}`;
}

function setStatus(message) {
    elements.statusBadge.textContent = message;
}

function saveRecentCity(city) {
    const existingCities = getRecentCities().filter((item) => item.toLowerCase() !== city.toLowerCase());
    const updatedCities = [city, ...existingCities].slice(0, 5);
    localStorage.setItem(RECENT_CITIES_KEY, JSON.stringify(updatedCities));
}

function getRecentCities() {
    try {
        const parsed = JSON.parse(localStorage.getItem(RECENT_CITIES_KEY));
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function populateRecentCities(selectedCity = "") {
    const cities = getRecentCities();

    if (!cities.length) {
        elements.recentCities.innerHTML = `<option value="">No recent searches yet</option>`;
        return;
    }

    const options = [`<option value="">Select a recent city</option>`]
        .concat(cities.map((city) => `<option value="${city}" ${city === selectedCity ? "selected" : ""}>${city}</option>`));

    elements.recentCities.innerHTML = options.join("");
}

function formatLongDate(date) {
    return date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
    });
}

function toSentenceCase(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function celsiusToFahrenheit(value) {
    return (value * 9) / 5 + 32;
}

init();
