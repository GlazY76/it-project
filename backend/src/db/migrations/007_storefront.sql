-- Storefront fields: a short promise on the book, a structured delivery address,
-- and a delivery fee included in every order total.
-- Address (the single string) stays; Street/PostalCode/City/Country hold the parts when the
-- client sent them. DeliveryCents is 14.99 PLN (1499 grosze) for every order, including the
-- original ones, and that fee is added to TotalCents once here.

ALTER TABLE Books ADD COLUMN Subtitle TEXT;

ALTER TABLE Orders ADD COLUMN Street TEXT;
ALTER TABLE Orders ADD COLUMN PostalCode TEXT;
ALTER TABLE Orders ADD COLUMN City TEXT;
ALTER TABLE Orders ADD COLUMN Country TEXT;
ALTER TABLE Orders ADD COLUMN DeliveryCents INTEGER NOT NULL DEFAULT 1499 CHECK (DeliveryCents >= 0);

UPDATE Orders SET TotalCents = TotalCents + DeliveryCents;

-- Short promise under the title on the product page. Classic novels stay without one.
UPDATE Books SET Subtitle = 'A modern introduction to the language, the browser and Node.js.' WHERE Name = 'Eloquent JavaScript';
UPDATE Books SET Subtitle = 'Scope, closures and the parts of JavaScript that surprise people.' WHERE Name = 'You Don''t Know JS Yet: Scope & Closures';
UPDATE Books SET Subtitle = 'The first step into JavaScript, written for people starting from zero.' WHERE Name = 'You Don''t Know JS Yet: Get Started';
UPDATE Books SET Subtitle = 'A hands-on path from everyday Python to the tools working developers use.' WHERE Name = 'A Whirlwind Tour of Python';
UPDATE Books SET Subtitle = 'Python for people who already write code and want the language itself.' WHERE Name = 'Dive Into Python 3';
UPDATE Books SET Subtitle = 'Working with data in Python: notebooks, arrays and the tools around them.' WHERE Name = 'Python Data Science Handbook';
UPDATE Books SET Subtitle = 'Git, explained from the first commit to the history you will actually use.' WHERE Name = 'Pro Git';
UPDATE Books SET Subtitle = 'Functional programming in JavaScript, one small function at a time.' WHERE Name = 'Professor Frisby''s Mostly Adequate Guide to Functional Programming';
UPDATE Books SET Subtitle = 'The command line and HTTP, for the moments the browser is not enough.' WHERE Name = 'Everything curl';
