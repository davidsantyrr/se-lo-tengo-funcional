const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// @route   GET /api/notifications
// @desc    Obtener notificaciones del usuario
// @access  Private
router.get('/', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Obtener notificaciones de postulaciones (para empleadores)
    const applicationNotifications = await db.query(
      `SELECT 
        'application' as tipo,
        p.id as postulacion_id,
        pub.id as publicacion_id,
        pub.titulo,
        u.nombre as postulante_nombre,
        pr.foto_perfil_url as postulante_foto,
        p.fecha_postulacion as fecha,
        false as leida
       FROM postulaciones p
       JOIN publicaciones pub ON p.publicacion_id = pub.id
       JOIN usuarios u ON p.postulante_id = u.id
       LEFT JOIN perfiles pr ON u.id = pr.usuario_id
       WHERE pub.usuario_id = $1
       ORDER BY p.fecha_postulacion DESC
       LIMIT 20`,
      [userId]
    );

    // Obtener notificaciones de contrataciones (para trabajadores)
    const contractNotifications = await db.query(
      `SELECT 
        'contract' as tipo,
        c.id as contrato_id,
        pub.titulo,
        u.nombre as empleador_nombre,
        pr.foto_perfil_url as empleador_foto,
        c.fecha_contratacion as fecha,
        false as leida
       FROM contratos c
       JOIN publicaciones pub ON c.publicacion_id = pub.id
       JOIN usuarios u ON pub.usuario_id = u.id
       LEFT JOIN perfiles pr ON u.id = pr.usuario_id
       WHERE c.trabajador_id = $1
       ORDER BY c.fecha_contratacion DESC
       LIMIT 20`,
      [userId]
    );

    const allNotifications = [
      ...applicationNotifications.rows,
      ...contractNotifications.rows
    ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    res.json(allNotifications);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

module.exports = router;
