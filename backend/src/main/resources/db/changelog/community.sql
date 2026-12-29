CREATE TABLE community_guard (id integer PRIMARY KEY);
INSERT INTO community_guard VALUES (1);
CREATE TABLE community_profile (
    username varchar(40) PRIMARY KEY REFERENCES library_account(username),
    alias varchar(40) NOT NULL,
    show_badge boolean NOT NULL DEFAULT false
);
CREATE TABLE community_category (id varchar(24) PRIMARY KEY, name varchar(80) NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true);
INSERT INTO community_category(id,name) VALUES ('reading','Điểm sách'), ('ideas','Văn hóa đọc'), ('library','Thư viện');
CREATE TABLE community_entry (
    id varchar(40) PRIMARY KEY,
    author varchar(40) NOT NULL REFERENCES library_account(username),
    kind varchar(16) NOT NULL,
    post_id varchar(40) REFERENCES community_entry(id),
    parent_id varchar(40) REFERENCES community_entry(id),
    published integer,
    working integer,
    deleted boolean NOT NULL DEFAULT false,
    created_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((kind='COMMENT')=(post_id IS NOT NULL))
);
CREATE INDEX community_threads ON community_entry(post_id,parent_id);
CREATE INDEX community_author ON community_entry(author);
CREATE TABLE community_revision (
    entry_id varchar(40) REFERENCES community_entry(id),
    version integer NOT NULL,
    title varchar(150) NOT NULL,
    body text NOT NULL,
    category_id varchar(24) REFERENCES community_category(id),
    hashtags varchar(200) NOT NULL,
    spoiler boolean NOT NULL,
    allow_ai boolean NOT NULL,
    event_start timestamp with time zone,
    event_end timestamp with time zone,
    place varchar(250),
    status varchar(16) NOT NULL,
    reason varchar(500),
    submitted_at timestamp with time zone,
    published_at timestamp with time zone,
    PRIMARY KEY(entry_id,version)
);
CREATE TABLE community_book (
    entry_id varchar(40), version integer, book_id varchar(40) REFERENCES library_book(id), position integer NOT NULL,
    PRIMARY KEY(entry_id,version,book_id), UNIQUE(entry_id,version,position),
    FOREIGN KEY(entry_id,version) REFERENCES community_revision(entry_id,version)
);
CREATE INDEX community_book_lookup ON community_book(book_id);
CREATE TABLE community_interaction (
    username varchar(40) REFERENCES library_account(username),
    entry_id varchar(40) REFERENCES community_entry(id),
    kind varchar(10) NOT NULL CHECK (kind IN ('like','bookmark','helpful')),
    PRIMARY KEY(username,entry_id,kind)
);
CREATE INDEX community_interaction_entry ON community_interaction(entry_id,kind);
CREATE TABLE reading_wishlist (
    reader_id varchar(40) REFERENCES library_reader(id), book_id varchar(40) REFERENCES library_book(id),
    saved_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(reader_id,book_id)
);
CREATE TABLE book_review (
    reader_id varchar(40) REFERENCES library_reader(id), book_id varchar(40) REFERENCES library_book(id),
    stars integer NOT NULL CHECK(stars BETWEEN 1 AND 5), PRIMARY KEY(reader_id,book_id)
);
CREATE TABLE community_decision (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, entry_id varchar(40), version integer,
    actor varchar(40) REFERENCES library_account(username), action varchar(20), reason varchar(500),
    decided_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(entry_id,version) REFERENCES community_revision(entry_id,version)
);
