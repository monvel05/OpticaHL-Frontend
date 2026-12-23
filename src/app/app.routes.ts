import { Routes } from '@angular/router';
import { roleGuard } from './core/auth/guard/role.guard';

export const routes: Routes = [
  {
    path: 'auth',
    loadComponent: () => import('./layouts/auth-layout/auth-layout.component').then(m => m.AuthLayoutComponent),
    children: [
      {
        path: 'login',
        loadComponent: () => import('./features/login/login.page').then(m => m.LoginPage)
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' }
    ]
  },
  
  // ==========================================
  // RUTAS PROTEGIDAS CON CONTROL DE ROLES
  // ==========================================
  {
    path: 'dashboard', 
    loadComponent: () => import('./features/dashboard/dashboard.page').then(m => m.DashboardPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'MOSTRADOR', 'CAJA', 'OPTOMETRISTA'] }
  },
  {
    path: 'inventario',
    loadComponent: () => import('./features/inventario/inventario.page').then(m => m.InventarioPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'INVENTARIO'] } 
  },
  {
    path: 'descuento',
    loadComponent: () => import('./features/descuento/descuento.page').then(m => m.DescuentoPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR'] }
  },
  {
    path: 'convenios',
    loadComponent: () => import('./features/convenios/convenios.page').then(m => m.ConveniosPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'CONTADOR'] }
  },
  {
    path: 'caja',
    loadComponent: () => import('./features/caja/caja.page').then(m => m.CajaPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['CAJA', 'CAJER@', 'ADMINISTRADOR'] } 
  },
  {
    path: 'cortecaja',
    loadComponent: () => import('./features/cortecaja/cortecaja.page').then(m => m.CortecajaPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['CAJA', 'CAJER@', 'ADMINISTRADOR'] } 
  },
  {
    path: 'mostrador',
    loadComponent: () => import('./features/mostrador/mostrador.page').then(m => m.MostradorPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['MOSTRADOR', 'ADMINISTRADOR'] } 
  },
  {
    path: 'crrito',
    loadComponent: () => import('./features/crrito/crrito.page').then(m => m.CrritoPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['MOSTRADOR', 'ADMINISTRADOR'] } 
  },
  {
    path: 'optometrista', 
    loadComponent: () => import('./features/optometrista/optometrista.page').then(m => m.OptometristaPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['OPTOMETRISTA', 'ADMINISTRADOR'] } 
  },
  {
    path: 'operadores', 
    loadComponent: () => import('./features/operadores/operadores.page').then(m => m.OperadoresPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR'] }
  },
  {
    path: 'sucursales',
    loadComponent: () => import('./features/sucursales/sucursales.page').then(m => m.SucursalesPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'MOSTRADOR', 'CAJA', 'CAJER@', 'OPTOMETRISTA', 'INVENTARIO', 'CONTADOR'] }
  },
 {
    path: 'refraccion',
    loadComponent: () => import('./features/refraccion/refraccion.page').then(m => m.RefraccionPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'CONTADOR', 'CAJA', 'CAJER@', 'MOSTRADOR'] }
  },
  {
    path: 'facturacion',
    loadComponent: () => import('./features/facturacion/facturacion.page').then(m => m.FacturacionPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'CONTADOR', 'CAJA', 'CAJER@', 'MOSTRADOR'] }
  },
  {
    path: 'reportes',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'proveedores',
    loadComponent: () => import('./features/proveedores/proveedores.page').then( m => m.ProveedoresPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'INVENTARIO'] }
  },
  {
    path: 'compras',
    loadComponent: () => import('./features/compras/compras.page').then( m => m.ComprasPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'INVENTARIO'] }
  },
  {
    path: 'vales-inventario',
    loadComponent: () => import('./features/vales-inventario/vales-inventario.page').then( m => m.ValesInventarioPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'INVENTARIO'] }
  },
  {
    path: 'garantias',
    loadComponent: () => import('./features/garantias/garantias.page').then(m => m.GarantiasPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR', 'INVENTARIO', 'MOSTRADOR', 'CAJA', 'CAJERO', 'CAJER@'] }
  },
  {
    path: 'auditoria',
    loadComponent: () => import('./features/auditoria/auditoria.page').then(m => m.AuditoriaPage),
    canActivate: [roleGuard],
    data: { expectedRoles: ['ADMINISTRADOR'] }
  },
  // ==========================================
  // RUTAS PRUEBAS O REDIRECCIONES
  // ==========================================
  {
    path: '',
    redirectTo: 'auth/login', 
    pathMatch: 'full',
  },
  {
    path: '**', // Comodín al final
    redirectTo: 'auth/login' 
  },

];