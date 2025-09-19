
const express = require('express');
const router = express.Router();
const db = require('../db');
const upload = require('../middleware/upload-config'); // Importamos nuestra config de multer
const authMiddleware = require('../middleware/auth'); // Middleware para proteger rutas
const { body, validationResult } = require('express-validator');

// @route   POST /api/profile/upload-avatar
// @desc    Sube o actualiza la foto de perfil del usuario
// @access  Private
router.post('/upload-avatar', [authMiddleware, upload.single('avatar')], async (req, res) => {
  // `authMiddleware` añade el objeto `user` a `req`
  // `upload.single('avatar')` procesa un solo archivo del campo 'avatar'

  if (!req.file) {
    return res.status(400).json({ msg: 'No se ha subido ningún archivo.' });
  }

  try {
    // La ruta del archivo para guardar en la BD
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    // Actualizamos la tabla de perfiles
    // Usamos una subconsulta para obtener el ID del perfil basado en el usuario_id
    const result = await db.query(
      'UPDATE perfiles SET foto_perfil_url = $1 WHERE usuario_id = $2 RETURNING foto_perfil_url',
      [avatarUrl, req.user.id] // req.user.id viene del token JWT decodificado
    );

    if (result.rows.length === 0) {
      // Esto puede pasar si el usuario no tiene un perfil creado aún.
      // Podríamos optar por crear uno aquí.
      await db.query(
        'INSERT INTO perfiles (usuario_id, foto_perfil_url) VALUES ($1, $2)',
        [req.user.id, avatarUrl]
      );
    }

    res.json({ 
      msg: 'Foto de perfil actualizada con éxito', 
      avatarUrl: avatarUrl 
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

// @route   GET /api/profile/me
// @desc    Obtener el perfil del usuario autenticado
// @access  Private
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const userQuery = await db.query(
      `SELECT u.id, u.nombre, u.email, u.rol_id, p.foto_perfil_url, p.biografia, p.habilidades, p.disponibilidad, p.ubicacion
       FROM usuarios u
       LEFT JOIN perfiles p ON u.id = p.usuario_id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (userQuery.rows.length === 0) {
      return res.status(404).json({ msg: 'Usuario no encontrado' });
    }

    const user = userQuery.rows[0];
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error del servidor');
  }
});

// @route   PUT /api/profile/update
// @desc    Actualizar el perfil del usuario
// @access  Private
router.put(
  '/update',
  [
    authMiddleware,
    body('biografia', 'La biografía debe ser una cadena de texto').optional().isString(),
    body('ubicacion', 'La ubicación debe ser una cadena de texto').optional().isString(),
    body('disponibilidad', 'La disponibilidad debe ser una cadena de texto').optional().isString(),
    body('habilidades', 'Las habilidades deben ser un array').optional().isArray(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { biografia, ubicacion, disponibilidad, habilidades } = req.body;
    const userId = req.user.id;

    try {
      // Verificar si el perfil existe
      const existingProfile = await db.query(
        'SELECT usuario_id FROM perfiles WHERE usuario_id = $1',
        [userId]
      );

      if (existingProfile.rows.length === 0) {
        // Crear nuevo perfil
        await db.query(
          'INSERT INTO perfiles (usuario_id, biografia, ubicacion, disponibilidad, habilidades) VALUES ($1, $2, $3, $4, $5)',
          [userId, biografia, ubicacion, disponibilidad, habilidades]
        );
      } else {
        // Actualizar perfil existente
        await db.query(
          'UPDATE perfiles SET biografia = $1, ubicacion = $2, disponibilidad = $3, habilidades = $4 WHERE usuario_id = $5',
          [biografia, ubicacion, disponibilidad, habilidades, userId]
        );
      }

      res.json({ msg: 'Perfil actualizado exitosamente' });
    } catch (err) {
      console.error(err.message);
      res.status(500).send('Error del servidor');
    }
  }
);

module.exports = router;

