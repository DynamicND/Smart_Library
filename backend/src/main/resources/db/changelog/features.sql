ALTER TABLE library_copy ADD COLUMN retired boolean NOT NULL DEFAULT false;
ALTER TABLE library_loan ADD COLUMN return_condition varchar(10) CHECK (return_condition IN ('Tốt','Hỏng','Mất'));
ALTER TABLE library_loan ADD COLUMN return_reason varchar(500);
ALTER TABLE library_loan ADD COLUMN returned_at timestamp with time zone;
ALTER TABLE library_loan ADD COLUMN late boolean;
CREATE TABLE library_reminder (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    loan_id varchar(40) NOT NULL REFERENCES library_loan(id),
    due date NOT NULL,
    kind varchar(12) NOT NULL CHECK (kind IN ('UPCOMING','DUE','OVERDUE')),
    created_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at timestamp with time zone,
    invalidated_at timestamp with time zone,
    UNIQUE (loan_id,due,kind)
);
CREATE INDEX library_due_date ON library_loan(due,returned);
