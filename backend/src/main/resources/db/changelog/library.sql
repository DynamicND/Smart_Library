CREATE TABLE library_guard (id int PRIMARY KEY);
INSERT INTO library_guard VALUES (1);

CREATE TABLE library_reader (
    id varchar(40) PRIMARY KEY,
    name varchar(150) NOT NULL,
    expiry date NOT NULL,
    locked boolean NOT NULL DEFAULT false,
    personalized boolean NOT NULL DEFAULT false
);

CREATE TABLE library_account (
    username varchar(40) PRIMARY KEY,
    password_hash text NOT NULL,
    role varchar(10) NOT NULL CHECK (role IN ('reader', 'staff')),
    reader_id varchar(40) UNIQUE REFERENCES library_reader(id),
    CHECK ((role = 'reader') = (reader_id IS NOT NULL))
);

CREATE TABLE library_book (
    id varchar(40) PRIMARY KEY,
    title varchar(250) NOT NULL,
    author varchar(160) NOT NULL,
    isbn varchar(30) UNIQUE,
    genre varchar(80) NOT NULL,
    description text NOT NULL,
    active boolean NOT NULL DEFAULT true
);

CREATE TABLE library_copy (
    barcode varchar(40) PRIMARY KEY,
    book_id varchar(40) NOT NULL REFERENCES library_book(id),
    shelf varchar(100) NOT NULL,
    condition varchar(10) NOT NULL DEFAULT 'Tốt' CHECK (condition IN ('Tốt', 'Hỏng', 'Mất'))
);

CREATE TABLE library_loan (
    id varchar(40) PRIMARY KEY,
    barcode varchar(40) NOT NULL REFERENCES library_copy(barcode),
    reader_id varchar(40) NOT NULL REFERENCES library_reader(id),
    start_date date NOT NULL,
    due date NOT NULL,
    original_due date NOT NULL,
    returned date,
    renewed boolean NOT NULL DEFAULT false
);

CREATE UNIQUE INDEX library_unique_open_copy ON library_loan(barcode) WHERE returned IS NULL;
CREATE INDEX library_loan_reader ON library_loan(reader_id);
CREATE INDEX library_copy_book ON library_copy(book_id);

CREATE TABLE library_audit (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor varchar(40) NOT NULL REFERENCES library_account(username),
    action varchar(20) NOT NULL,
    target varchar(40) NOT NULL,
    recorded_at timestamptz NOT NULL DEFAULT now()
);
