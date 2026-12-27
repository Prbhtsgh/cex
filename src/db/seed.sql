INSERT INTO assets(symbol, name, decimals)
VALUES
    ('BTC', 'Bitcoin', 8),
    ('ETH', 'Ethereum', 8),
    ('USDT', 'Tether', 6)
ON CONFLICT (symbol) DO NOTHING;