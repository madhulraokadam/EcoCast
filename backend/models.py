"""Models and historical aggregations for EcoCast."""
from collections import defaultdict
from datetime import date, timedelta
from math import cos, pi, sin

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge

POLLUTANTS = ("pm2_5", "pm10", "ozone", "nitrogen_dioxide")
METEO = ("temperature_2m", "relative_humidity_2m", "wind_speed_10m", "precipitation")


def records(block):
    return {stamp: {key: values[i] for key, values in block.items() if key != "time"}
            for i, stamp in enumerate(block["time"])}


def seasonal_features(day):
    angle = 2 * pi * day.timetuple().tm_yday / 365.25
    return [sin(angle), cos(angle), sin(2 * angle), cos(2 * angle)]


def outlook(history, forecast):
    dates = [date.fromisoformat(row["date"]) for row in forecast]
    first = dates[0]
    training = [(date.fromisoformat(stamp), values) for stamp, values in history.items()
                if date.fromisoformat(stamp) < first
                and values["temperature_2m_mean"] is not None
                and values["precipitation_sum"] is not None]
    if len(training) < 365:
        raise ValueError("Insufficient historical observations for the 30-day model.")
    features = [seasonal_features(day) for day, _ in training]
    targets = [[row["temperature_2m_mean"], np.log1p(row["precipitation_sum"])]
               for _, row in training]
    model = Ridge(alpha=10).fit(features, targets)
    projected = [first + timedelta(days=i) for i in range(30)]
    predictions = model.predict([seasonal_features(day) for day in projected])
    mean = [(row["low"] + row["high"]) / 2 for row in forecast]
    adjustment = float(np.mean(np.array(mean[-3:]) - predictions[4:7, 0]))
    return [{"date": day.isoformat(),
             "temperature": round(mean[i] if i < 7 else float(predictions[i, 0])
                                  + adjustment * np.exp(-(i - 6) / 7), 1),
             "precipitation": round(forecast[i]["precipitation"] if i < 7 else
                                    max(0, float(np.expm1(predictions[i, 1]))), 1),
             "source": "Open-Meteo forecast" if i < 7 else "Seasonal ridge model"}
            for i, day in enumerate(projected)]


def predict_aqi(air, weather, current_hour, hours):
    def features(stamp):
        dt = date_time(stamp)
        preceding = [(dt - timedelta(hours=lag)).strftime("%Y-%m-%dT%H:%M")
                     for lag in (1, 24)]
        values = [weather.get(stamp, {}).get(key) for key in METEO]
        values += [air.get(past, {}).get(key) for past in preceding for key in POLLUTANTS]
        if any(value is None for value in values):
            return None
        angle = 2 * pi * dt.hour / 24
        return [*values, sin(angle), cos(angle)]

    training = [(features(stamp), row["us_aqi"]) for stamp, row in air.items()
                if stamp < current_hour and row["us_aqi"] is not None]
    training = [(x, y) for x, y in training if x is not None]
    model = None
    if len(training) >= 96:
        x, y = zip(*training)
        model = RandomForestRegressor(n_estimators=90, min_samples_leaf=4,
                                      random_state=42, n_jobs=1).fit(x, y)
    prediction = []
    for offset in range(1, hours + 1):
        stamp = (date_time(current_hour) + timedelta(hours=offset)).strftime("%Y-%m-%dT%H:%M")
        x = features(stamp)
        use_model = model is not None and x is not None
        value = model.predict([x])[0] if use_model else air.get(stamp, {}).get("us_aqi")
        prediction.append({"time": stamp + "Z", "aqi": round(value) if value is not None else None,
                           "source": "Random Forest" if use_model else "CAMS forecast"})
    return prediction, len(training)


def date_time(stamp):
    from datetime import datetime
    return datetime.fromisoformat(stamp)


def climate_summary(history, end_year):
    baseline_years = (end_year - 29, end_year - 19)
    recent_years = (end_year - 9, end_year)
    months = defaultdict(list)
    for stamp, values in history.items():
        temp, rain = values["temperature_2m_mean"], values["precipitation_sum"]
        if temp is not None and rain is not None:
            months[(int(stamp[:4]), int(stamp[5:7]))].append((temp, rain))

    def series(start, end):
        result = []
        for month in range(1, 13):
            blocks = [months[(year, month)] for year in range(start, end + 1)]
            blocks = [block for block in blocks if len(block) >= 28]
            if not blocks:
                raise ValueError("Incomplete climate archive for this location.")
            result.append((np.mean([np.mean([t for t, _ in b]) for b in blocks]),
                           np.mean([sum(r for _, r in b) for b in blocks])))
        return result

    baseline, recent = series(*baseline_years), series(*recent_years)
    reference = np.mean([temp for temp, _ in baseline])
    annual = []
    for year in range(end_year - 29, end_year + 1):
        blocks = [months[(year, month)] for month in range(1, 13)]
        if all(len(block) >= 28 for block in blocks):
            anomaly = np.mean([np.mean([t for t, _ in b]) for b in blocks]) - reference
            annual.append({"year": year, "anomaly": round(float(anomaly), 2),
                           "rainfall": round(sum(r for b in blocks for _, r in b), 1)})
    slope = np.polyfit([p["year"] for p in annual], [p["anomaly"] for p in annual], 1)[0]
    return {"baseline": list(baseline_years), "recent": list(recent_years),
            "delta": round(float(np.mean([temp for temp, _ in recent]) - reference), 2),
            "trend_per_decade": round(float(slope * 10), 2), "annual": annual,
            "monthly": [{"month": i + 1, "baseline": round(float(before[0]), 1),
                         "recent": round(float(after[0]), 1),
                         "baselineRain": round(float(before[1]), 1),
                         "recentRain": round(float(after[1]), 1)}
                        for i, (before, after) in enumerate(zip(baseline, recent))]}
