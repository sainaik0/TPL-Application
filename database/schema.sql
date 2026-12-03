-- TAL PREMIER LEAGUE (TPL) - MySQL Database Schema
-- Create database and all 9 core tables

CREATE DATABASE IF NOT EXISTS tpl_cricket
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tpl_cricket;

-- 1. Admins
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role VARCHAR(60) NOT NULL DEFAULT 'Administrator',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Tournaments
CREATE TABLE IF NOT EXISTS tournaments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  format ENUM('T20', 'T10', 'ODI', 'Custom') NOT NULL DEFAULT 'T20',
  overs_per_innings INT NOT NULL DEFAULT 20,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('Draft', 'Ongoing', 'Completed') NOT NULL DEFAULT 'Draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Teams
CREATE TABLE IF NOT EXISTS teams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tournament_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  short_code VARCHAR(8) NOT NULL,
  captain_name VARCHAR(120) NOT NULL,
  logo_url VARCHAR(255) DEFAULT NULL,
  badge_color VARCHAR(20) NOT NULL DEFAULT '#1E4E8C',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_teams_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
  UNIQUE KEY uq_team_name_per_tournament (tournament_id, name)
) ENGINE=InnoDB;

-- 4. Players
CREATE TABLE IF NOT EXISTS players (
  id INT AUTO_INCREMENT PRIMARY KEY,
  team_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  jersey_number INT NOT NULL,
  role ENUM('Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper') NOT NULL DEFAULT 'Batsman',
  photo_url VARCHAR(255) DEFAULT NULL,
  badge_color VARCHAR(20) NOT NULL DEFAULT '#1E4E8C',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_players_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Matches
CREATE TABLE IF NOT EXISTS matches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tournament_id INT NOT NULL,
  match_number INT NOT NULL,
  team_a_id INT NOT NULL,
  team_b_id INT NOT NULL,
  match_date DATE NOT NULL,
  match_time VARCHAR(20) NOT NULL,
  venue VARCHAR(160) NOT NULL,
  overs INT NOT NULL DEFAULT 20,
  status ENUM('Upcoming', 'Live', 'Completed', 'No Result') NOT NULL DEFAULT 'Upcoming',
  toss_winner_id INT DEFAULT NULL,
  toss_decision ENUM('bat', 'bowl') DEFAULT NULL,
  winner_team_id INT DEFAULT NULL,
  result_margin INT DEFAULT NULL,
  result_type ENUM('runs', 'wickets', 'tie', 'no_result', 'super_over') DEFAULT NULL,
  result_summary VARCHAR(255) DEFAULT NULL,
  man_of_the_match VARCHAR(120) DEFAULT NULL,
  man_of_the_match_player_id INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_matches_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_team_a FOREIGN KEY (team_a_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_team_b FOREIGN KEY (team_b_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_toss_winner FOREIGN KEY (toss_winner_id) REFERENCES teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_matches_winner FOREIGN KEY (winner_team_id) REFERENCES teams(id) ON DELETE SET NULL,
  CONSTRAINT fk_matches_motm_player FOREIGN KEY (man_of_the_match_player_id) REFERENCES players(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 6. Playing XI
CREATE TABLE IF NOT EXISTS playing_xi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  team_id INT NOT NULL,
  player_id INT NOT NULL,
  batting_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_xi_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_xi_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_xi_player FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
  UNIQUE KEY uq_playing_xi_player (match_id, player_id)
) ENGINE=InnoDB;

-- 7. Innings
CREATE TABLE IF NOT EXISTS innings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_number TINYINT NOT NULL,
  batting_team_id INT NOT NULL,
  bowling_team_id INT NOT NULL,
  total_runs INT NOT NULL DEFAULT 0,
  total_wickets INT NOT NULL DEFAULT 0,
  legal_balls INT NOT NULL DEFAULT 0,
  extras_total INT NOT NULL DEFAULT 0,
  wides INT NOT NULL DEFAULT 0,
  no_balls INT NOT NULL DEFAULT 0,
  byes INT NOT NULL DEFAULT 0,
  leg_byes INT NOT NULL DEFAULT 0,
  striker_id INT DEFAULT NULL,
  non_striker_id INT DEFAULT NULL,
  current_bowler_id INT DEFAULT NULL,
  target_runs INT DEFAULT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  all_out BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_innings_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_innings_bat_team FOREIGN KEY (batting_team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_innings_bowl_team FOREIGN KEY (bowling_team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_innings_striker FOREIGN KEY (striker_id) REFERENCES players(id) ON DELETE SET NULL,
  CONSTRAINT fk_innings_non_striker FOREIGN KEY (non_striker_id) REFERENCES players(id) ON DELETE SET NULL,
  CONSTRAINT fk_innings_bowler FOREIGN KEY (current_bowler_id) REFERENCES players(id) ON DELETE SET NULL,
  UNIQUE KEY uq_match_innings (match_id, innings_number)
) ENGINE=InnoDB;

-- 8. Balls (Ball-by-ball scoring)
CREATE TABLE IF NOT EXISTS balls (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  innings_id INT NOT NULL,
  ball_sequence INT NOT NULL,
  over_number INT NOT NULL DEFAULT 0,
  ball_in_over INT NOT NULL DEFAULT 0,
  batsman_id INT NOT NULL,
  non_striker_id INT NOT NULL,
  bowler_id INT NOT NULL,
  runs_off_bat INT NOT NULL DEFAULT 0,
  extras INT NOT NULL DEFAULT 0,
  extra_type ENUM('none', 'wide', 'no_ball', 'bye', 'leg_bye') NOT NULL DEFAULT 'none',
  is_legal_delivery BOOLEAN NOT NULL DEFAULT TRUE,
  is_four BOOLEAN NOT NULL DEFAULT FALSE,
  is_six BOOLEAN NOT NULL DEFAULT FALSE,
  is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
  wicket_type VARCHAR(40) DEFAULT NULL,
  dismissed_player_id INT DEFAULT NULL,
  fielder_id INT DEFAULT NULL,
  prev_striker_id INT DEFAULT NULL,
  prev_non_striker_id INT DEFAULT NULL,
  prev_bowler_id INT DEFAULT NULL,
  commentary_text VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_balls_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  CONSTRAINT fk_balls_innings FOREIGN KEY (innings_id) REFERENCES innings(id) ON DELETE CASCADE,
  CONSTRAINT fk_balls_batsman FOREIGN KEY (batsman_id) REFERENCES players(id) ON DELETE CASCADE,
  CONSTRAINT fk_balls_non_striker FOREIGN KEY (non_striker_id) REFERENCES players(id) ON DELETE CASCADE,
  CONSTRAINT fk_balls_bowler FOREIGN KEY (bowler_id) REFERENCES players(id) ON DELETE CASCADE,
  CONSTRAINT fk_balls_dismissed FOREIGN KEY (dismissed_player_id) REFERENCES players(id) ON DELETE SET NULL,
  CONSTRAINT fk_balls_fielder FOREIGN KEY (fielder_id) REFERENCES players(id) ON DELETE SET NULL,
  INDEX idx_balls_innings_seq (innings_id, ball_sequence)
) ENGINE=InnoDB;

-- 9. Points Table
CREATE TABLE IF NOT EXISTS points_table (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tournament_id INT NOT NULL,
  team_id INT NOT NULL,
  played INT NOT NULL DEFAULT 0,
  won INT NOT NULL DEFAULT 0,
  lost INT NOT NULL DEFAULT 0,
  no_result INT NOT NULL DEFAULT 0,
  tied INT NOT NULL DEFAULT 0,
  points INT NOT NULL DEFAULT 0,
  runs_scored INT NOT NULL DEFAULT 0,
  balls_faced INT NOT NULL DEFAULT 0,
  runs_conceded INT NOT NULL DEFAULT 0,
  balls_bowled INT NOT NULL DEFAULT 0,
  nrr DECIMAL(7, 3) NOT NULL DEFAULT 0.000,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_points_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE,
  CONSTRAINT fk_points_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  UNIQUE KEY uq_points_team (tournament_id, team_id)
) ENGINE=InnoDB;

-- 10. Admin Login Attempts (4 wrong attempts -> 5-minute lockout)
CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_key VARCHAR(160) PRIMARY KEY,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME DEFAULT NULL,
  last_attempt_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
