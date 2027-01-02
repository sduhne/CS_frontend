from django.core.management.base import BaseCommand, CommandError

from core import demo


class Command(BaseCommand):
    help = "Carga la empresa de demostración. Con --reset borra antes todas las operaciones."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Borra operaciones y catálogos antes de cargar.")

    def handle(self, *args, **options):
        if demo.has_demo_data() and not options["reset"]:
            raise CommandError("Ya hay datos. Usa --reset para borrarlos y volver a cargar el demo.")
        demo.load_demo(self.stdout, reset=options["reset"])
        self.stdout.write(self.style.SUCCESS("Datos de demostración cargados."))
