CREATE TABLE library_embedding (
    book_id varchar(40) PRIMARY KEY REFERENCES library_book(id),
    source_text text NOT NULL,
    model text NOT NULL,
    embedding vector(384) NOT NULL
);
CREATE TABLE library_summary (
    book_id varchar(40) PRIMARY KEY REFERENCES library_book(id),
    source_text text NOT NULL,
    version text NOT NULL,
    summary text NOT NULL
);
