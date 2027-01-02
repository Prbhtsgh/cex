CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(15) NOT NULL UNIQUE,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash text NOT NULL,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE assets (
    symbol VARCHAR(10) PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    decimals SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 8)
);

CREATE TABLE refresh_tokens (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TYPE transaction_type AS ENUM ('deposit', 'withdrawal', 'order_hold', 'order_release', 'trade');

CREATE TABLE wallets (
    user_id INTEGER NOT NULL REFERENCES users(id),
    asset VARCHAR(10) NOT NULL REFERENCES assets(symbol),
    available BIGINT NOT NULL DEFAULT 0 CHECK (available >= 0),
    held BIGINT NOT NULL DEFAULT 0 CHECK (held >= 0),
    PRIMARY KEY(user_id, asset)
);

CREATE TABLE wallet_transactions (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    asset VARCHAR(10) NOT NULL REFERENCES assets(symbol),
    type transaction_type NOT NULL,
    available_change BIGINT NOT NULL DEFAULT 0,
    held_change BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (available_change <> 0 OR held_change <> 0)
);

CREATE INDEX wallet_transactions_user_idx ON wallet_transactions (user_id, id DESC);
CREATE TYPE market_status AS ENUM ('active', 'halted');

CREATE TABLE markets (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    symbol VARCHAR(21) NOT NULL UNIQUE,
    base_asset VARCHAR(10) NOT NULL REFERENCES assets(symbol),
    quote_asset VARCHAR(10) NOT NULL REFERENCES assets(symbol),
    tick_size BIGINT NOT NULL CHECK (tick_size > 0),
    lot_size BIGINT NOT NULL CHECK (lot_size > 0),
    status market_status NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (base_asset <> quote_asset)
);

CREATE TYPE order_side AS ENUM ('buy', 'sell');
CREATE TYPE order_type AS ENUM ('limit', 'market');
CREATE TYPE order_status AS ENUM ('open', 'filled', 'cancelled');

CREATE TABLE orders (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    market_id INTEGER NOT NULL REFERENCES markets(id),
    client_order_id VARCHAR(36) NOT NULL,
    side order_side NOT NULL,
    type order_type NOT NULL,
    price BIGINT CHECK (price > 0),
    quantity BIGINT NOT NULL CHECK (quantity > 0),
    remaining_quantity BIGINT NOT NULL CHECK (remaining_quantity BETWEEN 0 AND quantity),
    status order_status NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, client_order_id),
    CHECK ((type = 'limit') = (price IS NOT NULL)),
    CHECK ((status = 'filled') = (remaining_quantity = 0))
);

CREATE INDEX orders_asks_idx ON orders (market_id, price, id) WHERE status = 'open' AND side = 'sell';
CREATE INDEX orders_bids_idx ON orders (market_id, price DESC, id) WHERE status = 'open' AND side = 'buy';
CREATE INDEX orders_user_idx ON orders (user_id, id DESC);

CREATE TABLE trades(
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    market_id INTEGER NOT NULL REFERENCES markets(id),
    buy_order_id INTEGER NOT NULL REFERENCES orders(id),
    sell_order_id INTEGER NOT NULL REFERENCES orders(id),
    taker_side order_side NOT NULL,
    price BIGINT NOT NULL CHECK (price > 0),
    quantity BIGINT NOT NULL CHECK (quantity > 0),
    quote_amount BIGINT NOT NULL CHECK (quote_amount > 0),
    buyer_fee BIGINT NOT NULL CHECK (buyer_fee >= 0),
    seller_fee BIGINT NOT NULL CHECK (seller_fee >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (buy_order_id <> sell_order_id)
);

CREATE INDEX trades_market_idx ON trades (market_id, id DESC);
CREATE INDEX trades_buy_order_idx ON trades (buy_order_id);
CREATE INDEX trades_sell_order_idc ON trades (sell_order_id);

ALTER TABLE wallet_transactions
    ADD COLUMN order_id INTEGER REFERENCES orders(id),
    ADD COLUMN trade_id INTEGER REFERENCES trades(id);

CREATE TYPE engine_command_type AS ENUM ('place', 'cancel');

CREATE TABLE engine_commands (
    command_id UUID PRIMARY KEY,
    type engine_command_type NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id),
    status_code INTEGER NOT NULL,
    response JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

