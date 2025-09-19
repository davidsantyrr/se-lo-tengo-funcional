
const jwt = require('jsonwebtoken');

// Middleware de autenticación mejorado con validación real de JWT
module.exports = function (req, res, next) {
  // Obtenemos el token del encabezado de autorización
  const token = req.header('Authorization')?.replace('Bearer ', '');

  // Si no hay token, devolvemos un error
  if (!token) {
    return res.status(401).json({ msg: 'No hay token, autorización denegada' });
  }

  try {
    // Usar JWT_SECRET del entorno o un valor por defecto para desarrollo
    const JWT_SECRET = process.env.JWT_SECRET || 'desarrollo_secreto_no_usar_en_produccion';
    
    // Intentar verificar el token como JWT real
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded.user || { id: decoded.id };
      return next();
    } catch (jwtError) {
      // Si falla la verificación JWT, intentar con el formato legacy para compatibilidad
      if (token.startsWith('user-')) {
        const userId = parseInt(token.split('-')[1]);
        if (!isNaN(userId) && userId > 0) {
          req.user = { id: userId };
          return next();
        }
      }
      throw new Error('Token inválido');
    }
  } catch (err) {
    console.error('Error de autenticación:', err.message);
    res.status(401).json({ msg: 'Token no es válido' });
  }
};
