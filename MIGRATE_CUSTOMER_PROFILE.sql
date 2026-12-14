-- نفّذ مرة واحدة على قاعدة D1 الحالية قبل نشر واجهة الحساب والعناوين.
ALTER TABLE users ADD COLUMN customer_name TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT '';
