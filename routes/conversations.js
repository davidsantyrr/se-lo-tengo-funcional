
const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// @route   GET /api/conversations
// @desc    Obtener todas las conversaciones del usuario
// @access  Private
router.get('/', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const conversations = await db.query(
      `SELECT 
        c.id,
        c.created_at,
        c.updated_at,
        CASE 
          WHEN c.user1_id = $1 THEN u2.nombre
          ELSE u1.nombre
        END as other_user_name,
        CASE 
          WHEN c.user1_id = $1 THEN u2.id
          ELSE u1.id
        END as other_user_id,
        CASE 
          WHEN c.user1_id = $1 THEN p2.foto_perfil_url
          ELSE p1.foto_perfil_url
        END as other_user_photo,
        m.content as last_message,
        m.sent_at as last_message_time
       FROM conversations c
       JOIN usuarios u1 ON c.user1_id = u1.id
       JOIN usuarios u2 ON c.user2_id = u2.id
       LEFT JOIN perfiles p1 ON u1.id = p1.usuario_id
       LEFT JOIN perfiles p2 ON u2.id = p2.usuario_id
       LEFT JOIN LATERAL (
         SELECT content, sent_at
         FROM messages
         WHERE conversation_id = c.id
         ORDER BY sent_at DESC
         LIMIT 1
       ) m ON true
       WHERE c.user1_id = $1 OR c.user2_id = $1
       ORDER BY COALESCE(m.sent_at, c.updated_at) DESC`,
      [userId]
    );

    res.json(conversations.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

// @route   POST /api/conversations/create
// @desc    Crear o encontrar una conversación con otro usuario
// @access  Private
router.post('/create', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { other_user_id } = req.body;

    if (!other_user_id) {
      return res.status(400).json({ msg: 'ID del otro usuario es requerido' });
    }

    if (userId == other_user_id) {
      return res.status(400).json({ msg: 'No puedes crear una conversación contigo mismo' });
    }

    // Asegurar orden consistente para evitar duplicados
    const user1 = Math.min(userId, other_user_id);
    const user2 = Math.max(userId, other_user_id);

    // Verificar si ya existe una conversación
    const existingConversation = await db.query(
      `SELECT id FROM conversations WHERE user1_id = $1 AND user2_id = $2`,
      [user1, user2]
    );

    if (existingConversation.rows.length > 0) {
      return res.json({ id: existingConversation.rows[0].id });
    }

    // Crear nueva conversación
    const newConversation = await db.query(
      'INSERT INTO conversations (user1_id, user2_id) VALUES ($1, $2) RETURNING *',
      [user1, user2]
    );

    res.status(201).json(newConversation.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

// @route   GET /api/conversations/:id
// @desc    Obtener detalles de una conversación específica
// @access  Private
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const conversationId = req.params.id;

    const conversation = await db.query(
      `SELECT 
        c.id,
        c.created_at,
        CASE 
          WHEN c.user1_id = $1 THEN u2.nombre
          ELSE u1.nombre
        END as other_user_name,
        CASE 
          WHEN c.user1_id = $1 THEN u2.id
          ELSE u1.id
        END as other_user_id,
        CASE 
          WHEN c.user1_id = $1 THEN p2.foto_perfil_url
          ELSE p1.foto_perfil_url
        END as other_user_photo
       FROM conversations c
       JOIN usuarios u1 ON c.user1_id = u1.id
       JOIN usuarios u2 ON c.user2_id = u2.id
       LEFT JOIN perfiles p1 ON u1.id = p1.usuario_id
       LEFT JOIN perfiles p2 ON u2.id = p2.usuario_id
       WHERE c.id = $2 AND (c.user1_id = $1 OR c.user2_id = $1)`,
      [userId, conversationId]
    );

    if (conversation.rows.length === 0) {
      return res.status(404).json({ msg: 'Conversación no encontrada' });
    }

    res.json(conversation.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

// @route   GET /api/conversations/:id/messages
// @desc    Obtener mensajes de una conversación
// @access  Private
router.get('/:id/messages', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const conversationId = req.params.id;

    // Verificar que el usuario pertenece a la conversación
    const conversationCheck = await db.query(
      'SELECT id FROM conversations WHERE id = $1 AND (user1_id = $2 OR user2_id = $2)',
      [conversationId, userId]
    );

    if (conversationCheck.rows.length === 0) {
      return res.status(403).json({ msg: 'No tienes acceso a esta conversación' });
    }

    const messages = await db.query(
      `SELECT 
        m.*,
        u.nombre as sender_name,
        p.foto_perfil_url as sender_photo
       FROM messages m
       JOIN usuarios u ON m.sender_id = u.id
       LEFT JOIN perfiles p ON u.id = p.usuario_id
       WHERE m.conversation_id = $1
       ORDER BY m.sent_at ASC`,
      [conversationId]
    );

    res.json(messages.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

module.exports = router;
