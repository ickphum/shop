// Startup file for cPanel/Passenger. Passenger loads it with require(), so this file must be CommonJS;
// the real (ES module) server lives in server.mjs and is loaded with a dynamic import().
import('./server.mjs').catch((err) => { console.error(err); process.exit(1); });
