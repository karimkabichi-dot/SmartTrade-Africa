const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { getDb } = require('../database/db');

const router = express