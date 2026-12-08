import unittest
from ndzerak_g32 import *

class TestG32(unittest.TestCase):
    def test_counts(self):
        self.assertEqual(len(registry()),141)
        self.assertEqual(len(catalog()),433)
    def test_plural(self):
        self.assertEqual(plural("Цвэк"),"Цвэкэзв")
        self.assertEqual(plural("Лавэ",countable=True),"Лавэзв")
        self.assertEqual(plural("Цвэк",explicit_count=True),"Цвэк")
        with self.assertRaises(ValueError): plural("Мцур")
        with self.assertRaises(ValueError): plural("Мдзар",countable=True)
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

    def test_open_ending(self):
        self.assertTrue(all(x['form'][-1].lower() in VOWELS for x in generate_with_profile('test',10,7,profiles={'test':((0,1,0),['у'])},vowels=VOWELS,vowel_weights=[5,5,3,3,2,1],onset_groups=(V1_COMMON_CHITTER,V1_RARE_CHITTER,V1_SIMPLE),syllable_factory=Syllable,check=check_word,render_word=render,medial_codas=[''])))
    def test_blocked(self):
        blocked=list(registry())+[x['form'] for x in catalog()]
        for profile in PROFILES:
            rows=generate(profile,20,7,blocked)
            for row in rows:
                self.assertFalse(any(distance_one(row['form'],x) for x in blocked))
                blocked.append(row['form'])
    def test_validate_name(self):
        self.assertTrue(validate_name("Црэмин")["ordinary_structure"])
        self.assertEqual(validate_name("Дзэх")["status"],"registered_exception")
        self.assertEqual(validate_name("abc")["status"],"invalid_spelling")
        self.assertEqual(validate_name("Цхаридзрэв")["status"],"existing_form")
    def test_near_warning(self):
        a=generate("star",20,42,near=False)
        b=generate("star",20,42,blocked=[x["form"][:-1]+"д" for x in a],near=False)
        self.assertTrue(any(x["near_matches"] for x in b))

if __name__=="__main__": unittest.main()
