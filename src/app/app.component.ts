import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

// Importaciones de Ionic Standalone
import { 
  IonApp, IonRouterOutlet, IonMenu, IonHeader, IonToolbar, IonTitle, 
  IonContent, IonList, IonItem, IonIcon, IonLabel, IonMenuToggle, IonFooter,
  ModalController, IonAvatar, IonBadge
} from '@ionic/angular/standalone'; 

// Servicios y Componentes
import { AuthService, Usuario } from './core/services/auth.service';
import { ModalSoporteComponent } from './shared/components/modal-soporte/modal-soporte.component';

// Importación y registro de Iconos
import { addIcons } from 'ionicons';
import { 
  cubeOutline, cashOutline, documentTextOutline, 
  peopleOutline, logOutOutline, cartOutline, eyeOutline, barChartOutline, receiptOutline,
  lockClosedOutline, keyOutline, checkmarkCircleOutline, alertCircleOutline, closeCircleOutline,
  businessOutline, pricetagOutline, helpBuoyOutline, warningOutline, bulbOutline, sendOutline,
  arrowBack, arrowBackOutline, chevronBack, chevronBackOutline, shieldCheckmarkOutline
} from 'ionicons/icons';

// Interfaz para la configuración de las rutas
interface AppPage {
  title: string;
  url: string;
  icon: string;
  roles: string[]; // Qué roles pueden ver este elemento
}

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    RouterModule,
    IonApp,
    IonRouterOutlet,
    IonMenu,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonIcon,
    IonLabel,
    IonMenuToggle,
    IonFooter,
    IonAvatar,
    IonBadge
  ]
})
export class AppComponent implements OnInit, OnDestroy {
  public appPages: AppPage[] = [];
  public isAuthenticated = false;
  public currentUser: Usuario | null = null;
  
  private authSub!: Subscription;
  private userSub!: Subscription;

  // Catálogo maestro de todas las páginas del sistema y sus roles autorizados
  private allPages: AppPage[] = [
    { title: 'Mostrador', url: '/mostrador', icon: 'people-outline', roles: ['MOSTRADOR', 'ADMINISTRADOR'] },
    { title: 'Refacciones', url: '/refraccion', icon: 'document-text-outline', roles: ['ADMINISTRADOR', 'CONTADOR', 'CAJA', 'CAJER@', 'MOSTRADOR'] },
    { title: 'Caja', url: '/caja', icon: 'cash-outline', roles: ['CAJA', 'CAJER@', 'ADMINISTRADOR'] },
    { title: 'Facturación', url: '/facturacion', icon: 'receipt-outline', roles: ['ADMINISTRADOR', 'CONTADOR', 'CAJA', 'CAJER@', 'MOSTRADOR'] },
    { title: 'Corte de Caja', url: '/cortecaja', icon: 'document-text-outline', roles: ['CAJA', 'CAJER@', 'ADMINISTRADOR'] },
    { title: 'Inventario', url: '/inventario', icon: 'cube-outline', roles: ['ADMINISTRADOR', 'INVENTARIO'] },
    { title: 'Descuentos', url: '/descuento', icon: 'pricetag-outline', roles: ['ADMINISTRADOR'] },
    { title: 'Convenios', url: '/convenios', icon: 'business-outline', roles: ['ADMINISTRADOR', 'CONTADOR'] },
    { title: 'Operadores', url: '/operadores', icon: 'people-outline', roles: ['ADMINISTRADOR'] },
    { title: 'Sucursales', url: '/sucursales', icon: 'business-outline', roles: ['ADMINISTRADOR', 'MOSTRADOR', 'CAJA', 'CAJER@', 'OPTOMETRISTA', 'INVENTARIO', 'CONTADOR'] },
    { title: 'Optometrista', url: '/optometrista', icon: 'eye-outline', roles: ['OPTOMETRISTA', 'ADMINISTRADOR'] },
    { title: 'Dashboard', url: '/dashboard', icon: 'bar-chart-outline', roles: ['ADMINISTRADOR', 'MOSTRADOR', 'CAJA', 'OPTOMETRISTA'] },
    { title: 'Proveedores', url: '/proveedores', icon: 'people-outline', roles: ['ADMINISTRADOR', 'INVENTARIO'] },
    { title: 'Auditoría', url: '/auditoria', icon: 'shield-checkmark-outline', roles: ['ADMINISTRADOR'] }

  ];

  constructor(
    private authService: AuthService, 
    private router: Router,
    private modalCtrl: ModalController
  ) {
    // 1. Registramos los iconos globalmente para Standalone
    addIcons({
      'cube-outline': cubeOutline,
      'cash-outline': cashOutline,
      'document-text-outline': documentTextOutline,
      'people-outline': peopleOutline,
      'cart-outline': cartOutline,
      'log-out-outline': logOutOutline,
      'eye-outline': eyeOutline,
      'receipt-outline': receiptOutline,
      'bar-chart-outline': barChartOutline,
      'lock-closed-outline': lockClosedOutline,
      'key-outline': keyOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'alert-circle-outline': alertCircleOutline,
      'close-circle-outline': closeCircleOutline,
      'business-outline': businessOutline,
      'pricetag-outline': pricetagOutline,
      'help-buoy-outline': helpBuoyOutline,
      'warning-outline': warningOutline,
      'bulb-outline': bulbOutline,
      'send-outline': sendOutline,
      'arrow-back': arrowBack,
      'arrow-back-outline': arrowBackOutline,
      'chevron-back': chevronBack,
      'chevron-back-outline': chevronBackOutline,
      'shield-checkmark-outline': shieldCheckmarkOutline,
      lockClosedOutline,
      keyOutline
    });
  }

  ngOnInit() {
    // 2. Suscribirse al estado booleano de autenticación (mostrar/ocultar menú)
    this.authSub = this.authService.isAuthenticated$.subscribe(isAuth => {
      this.isAuthenticated = isAuth;
    });

    // 3. Suscribirse al objeto Usuario para filtrar los módulos disponibles
    this.userSub = this.authService.currentUser$.subscribe((user: Usuario | null) => {
      this.currentUser = user;
      if (user) {
        this.buildMenuForUser(user);
      } else {
        this.appPages = [];
      }
    });
  }

  ngOnDestroy() {
    // Limpieza de suscripciones para evitar memory leaks
    if (this.authSub) this.authSub.unsubscribe();
    if (this.userSub) this.userSub.unsubscribe();
  }

  /**
   * Abre el modal de reporte de falla o petición de función hacia soporte
   */
  async abrirModalSoporte() {
    const modal = await this.modalCtrl.create({
      component: ModalSoporteComponent,
      componentProps: {
        rutaActual: this.router.url
      }
    });
    await modal.present();
  }

  /**
   * Filtra el catálogo maestro de páginas basado en el/los rol(es) del usuario actual
   */
  private buildMenuForUser(user: Usuario) {
    const userRolesRaw = user.roles || (user as any).rol || [];
    const rolesArray = Array.isArray(userRolesRaw) ? userRolesRaw : [userRolesRaw];
    const uppercaseRoles = rolesArray.map(r => String(r).toUpperCase());

    this.appPages = this.allPages.filter(page => 
      // Comprueba si al menos UNO de los roles del usuario coincide con los permitidos en la página
      page.roles.some(rolPermitido => uppercaseRoles.includes(rolPermitido.toUpperCase()))
    );
  }

  /**
   * Función para cerrar sesión desde el menú
   */
  async logout() {
    await this.authService.logout();
  }
}