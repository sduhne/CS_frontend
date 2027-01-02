from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand

from core import demo
from core.setup import load_base_data


class Command(BaseCommand):
    help = "Deja la instancia lista para arrancar: migraciones, datos base y, en modo demo, datos de prueba."

    def handle(self, *args, **options):
        call_command("migrate", interactive=False, verbosity=0)
        load_base_data()
        if settings.DEMO_MODE:
            if demo.has_demo_data():
                demo.ensure_demo_users()
                self.stdout.write("Kepler listo. Los datos de demostración ya estaban cargados.")
            else:
                self.stdout.write("Cargando datos de demostración…")
                demo.load_demo(self.stdout)
                self.stdout.write("Kepler listo con datos de demostración.")
        else:
            self.stdout.write("Kepler listo.")
