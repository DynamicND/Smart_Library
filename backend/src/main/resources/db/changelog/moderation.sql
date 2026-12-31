ALTER TABLE community_category ADD COLUMN name_key varchar(160) UNIQUE;
ALTER TABLE community_entry ADD COLUMN hidden_reason varchar(500);
ALTER TABLE community_entry ADD COLUMN featured_at timestamp with time zone;
ALTER TABLE community_profile ADD COLUMN consent_at timestamp with time zone;
ALTER TABLE community_revision ADD COLUMN reuse_changed_at timestamp with time zone;
ALTER TABLE community_interaction ADD COLUMN created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL;
CREATE TABLE community_read (
    username varchar(40) REFERENCES library_account(username),
    entry_id varchar(40) REFERENCES community_entry(id),
    read_day date NOT NULL,
    read_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(username,entry_id,read_day)
);
CREATE TABLE community_report (
    id varchar(40) PRIMARY KEY,
    reporter varchar(40) NOT NULL REFERENCES library_account(username),
    entry_id varchar(40) NOT NULL,
    version integer NOT NULL,
    reason varchar(20) NOT NULL,
    detail varchar(500) NOT NULL,
    status varchar(12) NOT NULL DEFAULT 'OPEN',
    open_key varchar(40),
    created_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at timestamp with time zone,
    actor varchar(40) REFERENCES library_account(username),
    resolution varchar(500),
    UNIQUE(reporter,open_key),
    FOREIGN KEY(entry_id,version) REFERENCES community_revision(entry_id,version),
    CHECK ((status='OPEN' AND open_key IS NOT NULL AND open_key=entry_id)
        OR (status IN ('DISMISSED','ACTIONED') AND open_key IS NULL))
);
CREATE INDEX community_reports_status ON community_report(status,created_at);
