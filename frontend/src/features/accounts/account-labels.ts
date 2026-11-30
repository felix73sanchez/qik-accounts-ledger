export function accountTypeLabel(type: string): string {
  switch (type) {
    case 'SAVINGS': return 'Ahorros';
    case 'CHECKING': return 'Corriente';
    default: return 'Tipo no disponible';
  }
}

export function accountStatusLabel(status: string): string {
  switch (status) {
    case 'ACTIVE': return 'Activa';
    case 'BLOCKED': return 'Bloqueada';
    case 'CLOSED': return 'Cerrada';
    default: return 'Estado no disponible';
  }
}
