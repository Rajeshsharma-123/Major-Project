-- Migration 001: Core relational schema for Anti-Fraud Review Ecosystem
-- Run order: users → merchants → transactions → verified_tokens → reviews

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- USERS: End-users who submit reviews
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    username        VARCHAR(100) NOT NULL,
    password_hash   VARCHAR(255),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- ---------------------------------------------------------------------------
-- MERCHANTS: Physical businesses being reviewed
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS merchants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    business_lat    DECIMAL(10, 8) NOT NULL,
    business_lng    DECIMAL(11, 8) NOT NULL,
    secret_key      VARCHAR(128) NOT NULL,
    address         TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_merchants_lat CHECK (business_lat BETWEEN -90 AND 90),
    CONSTRAINT chk_merchants_lng CHECK (business_lng BETWEEN -180 AND 180)
);

CREATE INDEX IF NOT EXISTS idx_merchants_name ON merchants (name);

-- ---------------------------------------------------------------------------
-- TRANSACTIONS: Purchase records that anchor review eligibility
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    merchant_id         UUID NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
    user_id             UUID REFERENCES users(id) ON DELETE SET NULL,
    external_ref        VARCHAR(255) NOT NULL,
    amount              DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    currency            CHAR(3) NOT NULL DEFAULT 'USD',
    status              VARCHAR(20) NOT NULL DEFAULT 'completed'
                            CHECK (status IN ('pending', 'completed', 'refunded', 'cancelled')),
    transaction_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_transactions_external_ref UNIQUE (merchant_id, external_ref)
);

CREATE INDEX IF NOT EXISTS idx_transactions_merchant_id ON transactions (merchant_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions (status);

-- ---------------------------------------------------------------------------
-- VERIFIED TOKENS: TrustStamp tokens with consumption lifecycle
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS verified_tokens (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id      UUID NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
    token_hash          VARCHAR(64) NOT NULL,
    issued_at           TIMESTAMPTZ NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending', 'consumed', 'expired', 'revoked')),
    consumed_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_verified_tokens_hash UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS idx_verified_tokens_transaction_id ON verified_tokens (transaction_id);
CREATE INDEX IF NOT EXISTS idx_verified_tokens_status ON verified_tokens (status);
CREATE INDEX IF NOT EXISTS idx_verified_tokens_hash_status ON verified_tokens (token_hash, status);

-- ---------------------------------------------------------------------------
-- REVIEWS: Submitted reviews with multi-factor verification scores
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    merchant_id                 UUID NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
    transaction_id              UUID NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
    verified_token_id           UUID NOT NULL REFERENCES verified_tokens(id) ON DELETE RESTRICT,
    review_text                 TEXT NOT NULL,
    submission_lat              DECIMAL(10, 8) NOT NULL,
    submission_lng              DECIMAL(11, 8) NOT NULL,
    distance_offset_meters      DECIMAL(10, 2),
    token_trust_score           DECIMAL(5, 4) NOT NULL DEFAULT 0.0000,
    geo_trust_score             DECIMAL(5, 4) NOT NULL DEFAULT 0.0000,
    nlp_trust_score             DECIMAL(5, 4) NOT NULL DEFAULT 0.0000,
    behavioral_trust_score      DECIMAL(5, 4) NOT NULL DEFAULT 0.0000,
    ultimate_verification_score DECIMAL(5, 4) NOT NULL DEFAULT 0.0000,
    verification_status         VARCHAR(20) NOT NULL DEFAULT 'pending'
                                    CHECK (verification_status IN ('pending', 'approved', 'rejected')),
    rejection_reason            TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_reviews_submission_lat CHECK (submission_lat BETWEEN -90 AND 90),
    CONSTRAINT chk_reviews_submission_lng CHECK (submission_lng BETWEEN -180 AND 180),
    CONSTRAINT uq_reviews_one_per_transaction UNIQUE (transaction_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews (user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_merchant_id ON reviews (merchant_id);
CREATE INDEX IF NOT EXISTS idx_reviews_verification_status ON reviews (verification_status);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews (created_at DESC);

-- ---------------------------------------------------------------------------
-- Auto-update updated_at on row modification
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_merchants_updated_at
    BEFORE UPDATE ON merchants
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_transactions_updated_at
    BEFORE UPDATE ON transactions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_verified_tokens_updated_at
    BEFORE UPDATE ON verified_tokens
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_reviews_updated_at
    BEFORE UPDATE ON reviews
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
