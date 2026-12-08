import unittest
from ndzerak_g32 import *

class TestG32(unittest.TestCase):
    def test_counts(self):
        self.assertEqual(len(registry()),141)
        self.assertEqual(len(catalog()),420)
    def test_plural(self):
        self.assertEqual(plural("Цвэк"),"Цвэкэзв")
        self.assertEqual(plural("Лавэ",countable=True),"Лавэзв")
        self.assertEqual(plural("Цвэк",explicit_count=True),"Цвэк")
        with self.assertRaises(ValueError): plural("Мцур")
    def test_perfective(self):
        self.assertEqual(perfective("Мдзар",bounded=True),"Мдзарок")
        self.assertEqual(perfective("Дзрина",bounded=True),"Дзринак")
        with self.assertRaises(ValueError): perfective("Мцур",bounded=True)
    def test_ordinal(self):
        self.assertEqual(ordinal("Цзен"),"Цзенир")
    def test_compound(self):
        self.assertEqual(compound("Зэви","Тэвар")["form"],"зэвитэвар")
    def test_generation(self):
        for profile in PROFILES:
            a=generate(profile,20,7)
            self.assertEqual(a,generate(profile,20,7))
            self.assertEqual(len({x["form"] for x in a}),20)
            self.assertTrue(all(x["status"]=="candidate" for x in a))
    def test_distance(self):
        self.assertTrue(distance_one("Дзрух","Дзруц"))
        self.assertFalse(distance_one("Мцаш","Црэмин"))

if __name__=="__main__": unittest.main()
