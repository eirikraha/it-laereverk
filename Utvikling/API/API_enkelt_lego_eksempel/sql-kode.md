```sql
CREATE TABLE farger (
	fargeID SERIAL PRIMARY KEY,
	fargenavn varchar(255),
	hexadesimal_fargekode varchar(255)
);

CREATE TABLE legobrikker (
	legobrikkerID SERIAL PRIMARY KEY,
	brickID integer not null,
	fargeID integer not null REFERENCES farger(fargeID),
	x_studs integer not null,
	y_studs integer not null,
	z_height integer  not null
);

INSERT INTO farger (fargenavn) VALUES
	('Gul'),
	('Blå'),
	('Beige'),
	('Svart'),
	('Lakserosa'),
	('3am in shibuya');

INSERT INTO legobrikker (brickID, fargeID, x_studs, y_studs, z_height) VALUES
	('3001', 14, 2, 4, 1);

SELECT * FROM legobrikker;
```