-- Isolated Sketch Wings account database (D1).
CREATE TABLE IF NOT EXISTS pilots (
 id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE,
 salt TEXT NOT NULL, digest TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token TEXT PRIMARY KEY, pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_pilot ON sessions(pilot);
CREATE TABLE IF NOT EXISTS matches (
 id TEXT PRIMARY KEY, pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE,
 started INTEGER NOT NULL, finished INTEGER, kills INTEGER, outcome INTEGER, points INTEGER
);
CREATE INDEX IF NOT EXISTS matches_pilot ON matches(pilot,started);
CREATE TABLE IF NOT EXISTS limits (
 key TEXT NOT NULL, bucket INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(key,bucket)
);
CREATE VIEW IF NOT EXISTS standings AS
 SELECT p.id,p.name,COUNT(m.id) AS matches,COALESCE(SUM(m.kills),0) AS kills,
 COALESCE(SUM(CASE WHEN m.outcome=1 THEN 1 ELSE 0 END),0) AS wins,
 COALESCE(SUM(m.points),0) AS points
 FROM pilots p LEFT JOIN matches m ON m.pilot=p.id AND m.finished IS NOT NULL GROUP BY p.id,p.name;

-- Historical title floors for pilots who played before account XP.
CREATE TABLE IF NOT EXISTS pilot_titles (
 pilot TEXT PRIMARY KEY REFERENCES pilots(id) ON DELETE CASCADE,
 level INTEGER NOT NULL CHECK(level BETWEEN 0 AND 15)
);

CREATE TABLE IF NOT EXISTS live_pilots (
 tab TEXT PRIMARY KEY, pilot TEXT REFERENCES pilots(id) ON DELETE CASCADE,
 nickname TEXT NOT NULL, mode TEXT NOT NULL, room TEXT NOT NULL,
 host INTEGER NOT NULL, seen INTEGER NOT NULL, listing TEXT
);
CREATE INDEX IF NOT EXISTS live_seen ON live_pilots(seen);

CREATE TABLE IF NOT EXISTS pilot_visits (
 id INTEGER PRIMARY KEY AUTOINCREMENT, tab TEXT UNIQUE,
 pilot TEXT REFERENCES pilots(id) ON DELETE CASCADE, nickname TEXT NOT NULL,
 started INTEGER NOT NULL, seen INTEGER NOT NULL, activity TEXT NOT NULL,
 timeline TEXT NOT NULL, ip TEXT
);
CREATE INDEX IF NOT EXISTS visits_seen ON pilot_visits(seen);

CREATE TABLE IF NOT EXISTS flight_xp (
 pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE,
 flight TEXT NOT NULL, xp INTEGER NOT NULL CHECK(xp BETWEEN 20 AND 200),
 PRIMARY KEY(pilot,flight)
);

CREATE TABLE IF NOT EXISTS pilot_books (
 pilot TEXT PRIMARY KEY REFERENCES pilots(id) ON DELETE CASCADE,
 patch TEXT NOT NULL DEFAULT '', extra TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS flight_details (
 pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE,
 flight TEXT NOT NULL, finished INTEGER NOT NULL, custom INTEGER NOT NULL,
 elite INTEGER NOT NULL, detail TEXT NOT NULL, PRIMARY KEY(pilot,flight)
);
CREATE INDEX IF NOT EXISTS recent_details ON flight_details(pilot,finished DESC);

CREATE TABLE IF NOT EXISTS lobby_chat (
 id INTEGER PRIMARY KEY AUTOINCREMENT, pilot TEXT NOT NULL REFERENCES pilots(id) ON DELETE CASCADE,
 message TEXT NOT NULL, sent INTEGER NOT NULL
);
