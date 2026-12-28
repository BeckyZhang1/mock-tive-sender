function imei() {
  const digits = Array.from(
    crypto.getRandomValues(new Uint8Array(14)),
    (n) => n % 10,
  );
  const sum = digits.reduce((total, n, i) => {
    const v = i % 2 ? n * 2 : n;
    return total + Math.floor(v / 10) + (v % 10);
  }, 0);
  return digits.join("") + String((10 - (sum % 10)) % 10);
}

export function generate(account?: number) {
  const now = Date.now();
  const c = Math.round((2 + Math.random() * 6) * 100) / 100;
  const meters = Math.floor(Math.random() * 120);
  const id = imei();
  return {
    ...(account === undefined ? {} : { AccountId: account }),
    DeviceId: id,
    DeviceName: "Cold-" + id.slice(-6),
    EntryTimeEpoch: now,
    EntryTimeUtc: new Date(now).toISOString(),
    Temperature: { Celsius: c, Fahrenheit: Number((c * 1.8 + 32).toFixed(3)) },
    Humidity: { Percentage: Math.round(300 + Math.random() * 400) / 10 },
    Light: { Lux: 0 },
    Battery: { Percentage: Math.floor(Math.random() * 101) },
    Location: {
      Latitude: Number((40.81 + Math.random() * 0.01).toFixed(6)),
      Longitude: Number((-73.88 + Math.random() * 0.01).toFixed(6)),
      LocationMethod: "gps",
      Accuracy: {
        Meters: meters,
        Kilometers: meters / 1000,
        Miles: meters / 1609.344,
      },
    },
  };
}
