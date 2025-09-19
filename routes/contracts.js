const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

// @route   POST /api/contracts/hire-service
// @desc    Contratar un servicio
// @access  Private (empleadores)
router.post(
  '/hire-service',
  [
    authMiddleware,
    body('publicacion_id', 'ID de publicación requerido').isInt(),
    body('mensaje', 'Mensaje es requerido').not().isEmpty(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const empleadorId = req.user.id;
    const { publicacion_id, mensaje } = req.body;

    try {
      // Verificar rol del empleador
      const userRoleQuery = await db.query(
        'SELECT r.nombre FROM roles r JOIN usuarios u ON u.rol_id = r.id WHERE u.id = $1',
        [empleadorId]
      );
      const role = userRoleQuery.rows[0]?.nombre;

      if (role !== 'empleador' && role !== 'mixto') {
        return res.status(403).json({ msg: 'Solo empleadores pueden contratar servicios.' });
      }

      // Verificar que la publicación sea un servicio
      const publicacionQuery = await db.query(
        'SELECT tipo, usuario_id FROM publicaciones WHERE id = $1',
        [publicacion_id]
      );
      
      if (publicacionQuery.rows.length === 0) {
        return res.status(404).json({ msg: 'Publicación no encontrada.' });
      }

      const publicacion = publicacionQuery.rows[0];
      if (publicacion.tipo !== 'servicio') {
        return res.status(400).json({ msg: 'Solo se pueden contratar servicios.' });
      }

      const trabajadorId = publicacion.usuario_id;

      // Crear el contrato
      const contratoQuery = await db.query(
        `INSERT INTO contratos (publicacion_id, trabajador_id, empleador_id, mensaje, estado)
         VALUES ($1, $2, $3, $4, 'pendiente')
         RETURNING *`,
        [publicacion_id, trabajadorId, empleadorId, mensaje]
      );

      const contrato = contratoQuery.rows[0];

      // Crear conversación automáticamente para el chat
      const user1 = Math.min(empleadorId, trabajadorId);
      const user2 = Math.max(empleadorId, trabajadorId);
      
      const conversationData = await db.query(
        `INSERT INTO conversations (user1_id, user2_id) 
         VALUES ($1, $2) 
         ON CONFLICT DO NOTHING 
         RETURNING id`,
        [user1, user2]
      );

      const conversacionId = conversationData.rows[0]?.id;

      // Enviar mensaje inicial automático si se creó la conversación
      if (conversacionId) {
        await db.query(
          `INSERT INTO messages (conversation_id, sender_id, content)
           VALUES ($1, $2, $3)`,
          [conversacionId, empleadorId, `He contratado tu servicio: ${mensaje}`]
        );
      }

      res.status(201).json({
        msg: 'Servicio contratado exitosamente',
        contrato: contrato,
        conversacion_id: conversacionId
      });

    } catch (err) {
      console.error(err.message);
      if (err.code === '23505') {
        return res.status(400).json({ msg: 'Ya has contratado este servicio.' });
      }
      res.status(500).send('Error del servidor');
    }
  }
);

// @route   POST /api/contracts/accept/:id
// @desc    Aceptar un contrato
// @access  Private (trabajadores)
router.post('/accept/:id', authMiddleware, async (req, res) => {
  try {
    const contratoId = req.params.id;
    const trabajadorId = req.user.id;

    // Verificar que el contrato pertenece al trabajador
    const contratoQuery = await db.query(
      'SELECT * FROM contratos WHERE id = $1 AND trabajador_id = $2',
      [contratoId, trabajadorId]
    );

    if (contratoQuery.rows.length === 0) {
      return res.status(404).json({ msg: 'Contrato no encontrado.' });
    }

    // Actualizar estado del contrato
    await db.query(
      'UPDATE contratos SET estado = $1, fecha_aceptacion = CURRENT_TIMESTAMP WHERE id = $2',
      ['aceptado', contratoId]
    );

    res.json({ msg: 'Contrato aceptado exitosamente' });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

// @route   GET /api/contracts/my-contracts
// @desc    Obtener contratos del usuario (como trabajador o empleador)
// @access  Private
router.get('/my-contracts', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    // Contratos como trabajador
    const asWorker = await db.query(
      `SELECT 
        c.*,
        p.titulo,
        p.descripcion,
        u.nombre as empleador_nombre,
        pr.foto_perfil_url as empleador_foto,
        'worker' as mi_rol
       FROM contratos c
       JOIN publicaciones p ON c.publicacion_id = p.id
       JOIN usuarios u ON c.empleador_id = u.id
       LEFT JOIN perfiles pr ON u.id = pr.usuario_id
       WHERE c.trabajador_id = $1
       ORDER BY c.fecha_contratacion DESC`,
      [userId]
    );

    // Contratos como empleador
    const asEmployer = await db.query(
      `SELECT 
        c.*,
        p.titulo,
        p.descripcion,
        u.nombre as trabajador_nombre,
        pr.foto_perfil_url as trabajador_foto,
        'employer' as mi_rol
       FROM contratos c
       JOIN publicaciones p ON c.publicacion_id = p.id
       JOIN usuarios u ON c.trabajador_id = u.id
       LEFT JOIN perfiles pr ON u.id = pr.usuario_id
       WHERE c.empleador_id = $1
       ORDER BY c.fecha_contratacion DESC`,
      [userId]
    );

    const allContracts = [
      ...asWorker.rows,
      ...asEmployer.rows
    ].sort((a, b) => new Date(b.fecha_contratacion) - new Date(a.fecha_contratacion));

    res.json(allContracts);

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

module.exports = router;
