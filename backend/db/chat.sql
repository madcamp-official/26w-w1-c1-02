CREATE TABLE IF NOT EXISTS round_chat (
  id INT PRIMARY KEY AUTO_INCREMENT,
  round_id INT NOT NULL,
  game_player_id INT NOT NULL,
  message VARCHAR(255) NOT NULL,
  sent_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX chat_order (round_id, id),
  FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
  FOREIGN KEY (game_player_id) REFERENCES game_players(id) ON DELETE CASCADE
);
